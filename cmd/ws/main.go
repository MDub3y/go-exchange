package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/redis/go-redis/v9"

	"go-exchange/ws"
)

func main() {
	slog.SetDefault(slog.New(slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{
		Level: slog.LevelInfo,
	})))

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	// Redis — use ReadTimeout 0 so long-lived pub/sub connections don't time out.
	redisAddr := os.Getenv("REDIS_URL")
	if redisAddr == "" {
		redisAddr = "localhost:6379"
	}
	redisClient := redis.NewClient(&redis.Options{
		Addr:         redisAddr,
		Password:     os.Getenv("REDIS_PASSWORD"),
		MaxRetries:   5,
		DialTimeout:  5 * time.Second,
		ReadTimeout:  0, // disabled for pub/sub long-polling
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
	slog.Info("WebSocket server connected to Redis", "addr", redisAddr)

	wsServer := ws.NewServer(ctx, redisClient)
	defer wsServer.Close()

	port := os.Getenv("WS_PORT")
	if port == "" {
		port = "3001"
	}

	mux := http.NewServeMux()
	mux.Handle("/", wsServer)

	srv := &http.Server{
		Addr:    ":" + port,
		Handler: mux,
		// WebSocket connections are long-lived; only limit the HTTP upgrade phase.
		ReadHeaderTimeout: 10 * time.Second,
	}

	go func() {
		slog.Info("WebSocket server listening", "port", port)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			slog.Error("WebSocket server error", "error", err)
			os.Exit(1)
		}
	}()

	<-ctx.Done()
	slog.Info("Shutting down WebSocket server")

	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := srv.Shutdown(shutdownCtx); err != nil {
		slog.Error("WebSocket server forced shutdown", "error", err)
	}

	slog.Info("WebSocket server stopped")
}
