package api

import (
	"context"
	"encoding/json"
	"fmt"
	"log/slog"
	"math/rand"
	"os"
	"sync"
	"time"

	"github.com/redis/go-redis/v9"
)

// RedisManager handles the request-response pattern between the API and the engine.
//
// Flow per request:
//  1. Generate a unique clientId.
//  2. Subscribe to the clientId pub/sub channel.
//  3. Confirm the subscription is active (Receive waits for the Redis ACK).
//  4. LPUSH the QueueMessage to "messages" — the engine will pop and process it.
//  5. Wait for the engine to PUBLISH its response on the clientId channel.
//  6. Return the response payload to the caller.
type RedisManager struct {
	client *redis.Client
}

var (
	apiRMInstance *RedisManager
	apiRMOnce     sync.Once
)

// GetRedisManager returns the singleton API RedisManager.
// Reads REDIS_URL (default localhost:6379) and REDIS_PASSWORD from the environment.
func GetRedisManager() *RedisManager {
	apiRMOnce.Do(func() {
		addr := os.Getenv("REDIS_URL")
		if addr == "" {
			addr = "localhost:6379"
		}
		client := redis.NewClient(&redis.Options{
			Addr:         addr,
			Password:     os.Getenv("REDIS_PASSWORD"),
			MaxRetries:   3,
			DialTimeout:  5 * time.Second,
			ReadTimeout:  30 * time.Second,
			WriteTimeout: 5 * time.Second,
		})

		pingCtx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		if err := client.Ping(pingCtx).Err(); err != nil {
			slog.Error("Failed to connect to Redis", "addr", addr, "error", err)
			os.Exit(1)
		}

		apiRMInstance = &RedisManager{client: client}
		slog.Info("API connected to Redis", "addr", addr)
	})
	return apiRMInstance
}

// SendAndAwait pushes msg to the engine queue and blocks until the engine publishes
// a response on the caller's unique channel.
//
// The method subscribes BEFORE pushing to the queue, eliminating the race where the
// engine could respond before we start listening.
//
// The call respects ctx cancellation (e.g. HTTP client disconnect) and applies an
// additional 10 s hard timeout for the engine to respond.
func (r *RedisManager) SendAndAwait(ctx context.Context, msg MessageToEngine) (json.RawMessage, error) {
	clientId := randomClientId()

	pubsub := r.client.Subscribe(ctx, clientId)
	defer pubsub.Close()

	// Block until Redis confirms the SUBSCRIBE command has been processed.
	// This guarantees we won't miss the engine's response even if it arrives
	// immediately after we push to the queue.
	if _, err := pubsub.Receive(ctx); err != nil {
		return nil, fmt.Errorf("subscribe %s: %w", clientId, err)
	}

	payload, err := json.Marshal(QueueMessage{ClientId: clientId, Message: msg})
	if err != nil {
		return nil, fmt.Errorf("marshal message: %w", err)
	}
	if err := r.client.LPush(ctx, "messages", payload).Err(); err != nil {
		return nil, fmt.Errorf("lpush to messages queue: %w", err)
	}

	// Cap the total wait time regardless of the outer context.
	timeoutCtx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()

	for {
		iface, err := pubsub.Receive(timeoutCtx)
		if err != nil {
			return nil, fmt.Errorf("waiting for engine response: %w", err)
		}
		msg, ok := iface.(*redis.Message)
		if !ok {
			// Subscription confirmation or Pong — not a data message, keep waiting.
			continue
		}
		var resp EngineResponse
		if err := json.Unmarshal([]byte(msg.Payload), &resp); err != nil {
			return nil, fmt.Errorf("unmarshal engine response: %w", err)
		}
		return resp.Payload, nil
	}
}

// Close gracefully closes the underlying Redis connection.
func (r *RedisManager) Close() error {
	return r.client.Close()
}

func randomClientId() string {
	const chars = "abcdefghijklmnopqrstuvwxyz0123456789"
	b := make([]byte, 26)
	for i := range b {
		b[i] = chars[rand.Intn(len(chars))]
	}
	return string(b)
}
