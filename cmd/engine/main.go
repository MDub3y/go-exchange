package main

import (
	"context"
	"encoding/json"
	"log/slog"
	"os"
	"os/signal"
	"syscall"

	"go-exchange/internal"
)

func main() {
	// Structured JSON logging for production
	slog.SetDefault(slog.New(slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{
		Level: slog.LevelInfo,
	})))

	// Graceful shutdown on SIGINT / SIGTERM
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	redis := internal.GetRedisManager()
	defer func() {
		if err := redis.Close(); err != nil {
			slog.Error("Error closing Redis connection", "error", err)
		}
	}()

	engine := internal.NewEngine(ctx, redis)

	slog.Info("Engine started", "queue", "messages")

	for {
		select {
		case <-ctx.Done():
			slog.Info("Shutdown signal received, stopping engine")
			return
		default:
		}

		raw, err := redis.PopMessage(ctx, "messages")
		if err != nil {
			if ctx.Err() != nil {
				slog.Info("Context cancelled, stopping")
				return
			}
			slog.Error("Error reading from queue", "error", err)
			continue
		}
		if raw == "" {
			// BRPop timeout — no message, loop and check for shutdown
			continue
		}

		var qMsg internal.QueueMessage
		if err := json.Unmarshal([]byte(raw), &qMsg); err != nil {
			slog.Error("Failed to parse queue message", "error", err, "raw", raw)
			continue
		}

		engine.Process(qMsg.ClientId, qMsg.Message)
	}
}
