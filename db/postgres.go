package db

import (
	"context"
	"fmt"
	"log/slog"
	"os"

	"github.com/jackc/pgx/v5/pgxpool"
)

// DB wraps a pgxpool connection pool.
type DB struct {
	Pool *pgxpool.Pool
}

// NewDB creates a pool from DATABASE_URL env var (falls back to a local dev DSN).
func NewDB(ctx context.Context) (*DB, error) {
	dsn := os.Getenv("DATABASE_URL")
	if dsn == "" {
		dsn = "postgres://your_user:your_password@localhost:5432/my_database"
		slog.Warn("DATABASE_URL not set, using default DSN")
	}

	cfg, err := pgxpool.ParseConfig(dsn)
	if err != nil {
		return nil, fmt.Errorf("parse DATABASE_URL: %w", err)
	}

	pool, err := pgxpool.NewWithConfig(ctx, cfg)
	if err != nil {
		return nil, fmt.Errorf("create pool: %w", err)
	}

	if err := pool.Ping(ctx); err != nil {
		pool.Close()
		return nil, fmt.Errorf("ping: %w", err)
	}

	slog.Info("DB worker connected to PostgreSQL",
		"host", cfg.ConnConfig.Host,
		"db", cfg.ConnConfig.Database,
	)
	return &DB{Pool: pool}, nil
}

// Close releases all pool connections.
func (db *DB) Close() { db.Pool.Close() }
