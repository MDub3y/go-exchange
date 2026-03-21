package internal

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"os"
	"sync"
	"time"

	"github.com/redis/go-redis/v9"
)

type RedisManager struct {
	client *redis.Client
}

var (
	rmInstance *RedisManager
	rmOnce     sync.Once
)

// GetRedisManager returns the singleton RedisManager, connecting on first call.
// REDIS_URL env var overrides the default localhost:6379.
func GetRedisManager() *RedisManager {
	rmOnce.Do(func() {
		addr := os.Getenv("REDIS_URL")
		if addr == "" {
			addr = "localhost:6379"
		}

		client := redis.NewClient(&redis.Options{
			Addr:         addr,
			Password:     os.Getenv("REDIS_PASSWORD"),
			DB:           0,
			MaxRetries:   5,
			DialTimeout:  5 * time.Second,
			ReadTimeout:  30 * time.Second,
			WriteTimeout: 5 * time.Second,
		})

		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()

		if err := client.Ping(ctx).Err(); err != nil {
			slog.Error("Failed to connect to Redis", "addr", addr, "error", err)
			os.Exit(1)
		}

		rmInstance = &RedisManager{client: client}
		slog.Info("Connected to Redis", "addr", addr)
	})
	return rmInstance
}

// PopMessage performs a blocking right-pop on the given queue.
// Returns ("", nil) on timeout so the caller can loop and check for shutdown.
// Returns ("", ctx.Err()) when the context is cancelled.
func (r *RedisManager) PopMessage(ctx context.Context, queue string) (string, error) {
	result, err := r.client.BRPop(ctx, 5*time.Second, queue).Result()
	if errors.Is(err, redis.Nil) {
		return "", nil // timeout — no message available
	}
	if err != nil {
		return "", err
	}
	if len(result) < 2 {
		return "", fmt.Errorf("unexpected BRPop result length: %d", len(result))
	}
	return result[1], nil
}

// PushMessage appends a DbMessage to the db_processor queue (consumed by the DB worker).
func (r *RedisManager) PushMessage(message DbMessage) {
	data, err := json.Marshal(message)
	if err != nil {
		slog.Error("Failed to marshal DbMessage", "error", err)
		return
	}
	if err := r.client.LPush(context.Background(), "db_processor", data).Err(); err != nil {
		slog.Error("Failed to push to db_processor", "error", err)
	}
}

// PublishMessage publishes a WsMessage to a Redis pub/sub channel (consumed by the WS server).
func (r *RedisManager) PublishMessage(channel string, message WsMessage) {
	data, err := json.Marshal(message)
	if err != nil {
		slog.Error("Failed to marshal WsMessage", "channel", channel, "error", err)
		return
	}
	if err := r.client.Publish(context.Background(), channel, data).Err(); err != nil {
		slog.Error("Failed to publish WsMessage", "channel", channel, "error", err)
	}
}

// SendToApi publishes a response to the API via the client's private pub/sub channel.
func (r *RedisManager) SendToApi(clientId string, message MessageToApi) {
	data, err := json.Marshal(message)
	if err != nil {
		slog.Error("Failed to marshal MessageToApi", "clientId", clientId, "error", err)
		return
	}
	if err := r.client.Publish(context.Background(), clientId, data).Err(); err != nil {
		slog.Error("Failed to send to API client", "clientId", clientId, "error", err)
	}
}

// Close gracefully closes the Redis connection.
func (r *RedisManager) Close() error {
	return r.client.Close()
}
