package main

import (
	"context"
	"log/slog"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/redis/go-redis/v9"

	"go-exchange/db"
)

func main() {
	slog.SetDefault(slog.New(slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{
		Level: slog.LevelInfo,
	})))

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	// Redis
	redisAddr := os.Getenv("REDIS_URL")
	if redisAddr == "" {
		redisAddr = "localhost:6379"
	}
	redisClient := redis.NewClient(&redis.Options{
		Addr:         redisAddr,
		Password:     os.Getenv("REDIS_PASSWORD"),
		MaxRetries:   5,
		DialTimeout:  5 * time.Second,
		ReadTimeout:  30 * time.Second,
		WriteTimeout: 5 * time.Second,
	})
	defer redisClient.Close()

	pingCtx, cancel := context.WithTimeout(ctx, 5*time.Second)
	if err := redisClient.Ping(pingCtx).Err(); err != nil {
		cancel()
		slog.Error("Cannot connect to Redis", "addr", redisAddr, "error", err)
		os.Exit(1)
	}
	cancel()
	slog.Info("Connected to Redis", "addr", redisAddr)

	// PostgreSQL
	database, err := db.NewDB(ctx)
	if err != nil {
		slog.Error("Cannot connect to PostgreSQL", "error", err)
		os.Exit(1)
	}
	defer database.Close()

	// Run worker (blocks until ctx cancelled)
	db.NewWorker(redisClient, database).Run(ctx)

	slog.Info("DB worker exited cleanly")
}
