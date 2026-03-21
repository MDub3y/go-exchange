package db

import (
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"strconv"
	"time"

	"github.com/redis/go-redis/v9"
)

// Worker reads from the "db_processor" Redis queue and persists messages to PostgreSQL.
type Worker struct {
	redis *redis.Client
	db    *DB
}

// NewWorker creates a Worker with the given Redis client and database pool.
func NewWorker(redisClient *redis.Client, db *DB) *Worker {
	return &Worker{redis: redisClient, db: db}
}

// Run blocks, processing messages until ctx is cancelled.
func (w *Worker) Run(ctx context.Context) {
	slog.Info("DB worker started", "queue", "db_processor")

	for {
		// BRPop with a 5 s timeout so we check for shutdown every 5 s at most.
		result, err := w.redis.BRPop(ctx, 5*time.Second, "db_processor").Result()
		if errors.Is(err, redis.Nil) {
			continue // timeout — no message
		}
		if err != nil {
			if ctx.Err() != nil {
				slog.Info("DB worker stopping")
				return
			}
			slog.Error("BRPop error", "error", err)
			continue
		}

		if len(result) < 2 {
			continue
		}
		w.process(ctx, result[1])
	}
}

type envelope struct {
	Type string          `json:"type"`
	Data json.RawMessage `json:"data"`
}

func (w *Worker) process(ctx context.Context, raw string) {
	var env envelope
	if err := json.Unmarshal([]byte(raw), &env); err != nil {
		slog.Error("Failed to parse db_processor message", "error", err)
		return
	}

	switch env.Type {
	case MsgTradeAdded:
		var d TradeData
		if err := json.Unmarshal(env.Data, &d); err != nil {
			slog.Error("Failed to parse TradeData", "error", err)
			return
		}
		w.insertTrade(ctx, d)

	case MsgOrderUpdate:
		var d OrderUpdateData
		if err := json.Unmarshal(env.Data, &d); err != nil {
			slog.Error("Failed to parse OrderUpdateData", "error", err)
			return
		}
		w.updateOrder(ctx, d)

	default:
		slog.Warn("Unknown message type in db_processor", "type", env.Type)
	}
}

func (w *Worker) insertTrade(ctx context.Context, d TradeData) {
	price, err := strconv.ParseFloat(d.Price, 64)
	if err != nil {
		slog.Error("Invalid price", "price", d.Price, "error", err)
		return
	}
	volume, err := strconv.ParseFloat(d.Quantity, 64)
	if err != nil {
		slog.Error("Invalid quantity", "quantity", d.Quantity, "error", err)
		return
	}

	ts := time.UnixMilli(d.Timestamp).UTC()

	_, err = w.db.Pool.Exec(ctx,
		`INSERT INTO tata_prices (time, price, volume, market) VALUES ($1, $2, $3, $4)`,
		ts, price, volume, d.Market,
	)
	if err != nil {
		slog.Error("Failed to insert trade", "market", d.Market, "error", err)
		return
	}

	slog.Debug("Trade inserted",
		"market", d.Market,
		"price", d.Price,
		"qty", d.Quantity,
		"time", ts,
	)
}

func (w *Worker) updateOrder(ctx context.Context, d OrderUpdateData) {
	// TODO: persist order updates once an `orders` table is added (see db-seed).
	slog.Debug("ORDER_UPDATE received (not yet persisted)",
		"orderId", d.OrderId,
		"executedQty", d.ExecutedQty,
	)
}
