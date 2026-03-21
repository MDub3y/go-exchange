package main

import (
	"context"
	"log/slog"
	"os"
	"os/signal"
	"syscall"

	"go-exchange/mm"
)

func main() {
	slog.SetDefault(slog.New(slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{
		Level: slog.LevelInfo,
	})))

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	baseURL := os.Getenv("API_URL")
	if baseURL == "" {
		baseURL = "http://localhost:3000"
	}
	market := os.Getenv("MARKET")
	if market == "" {
		market = "TATA_INR"
	}
	userId := os.Getenv("USER_ID")
	if userId == "" {
		userId = "5"
	}

	mm.New(baseURL, market, userId).Run(ctx)
}
