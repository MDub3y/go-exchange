package main

import (
	"context"
	"log/slog"
	"os"

	"github.com/jackc/pgx/v5"
)

// steps are executed in order. Each step is idempotent via DROP IF EXISTS / IF NOT EXISTS.
var steps = []struct {
	name string
	sql  string
}{
	{
		name: "drop kline views",
		sql: `
			DROP MATERIALIZED VIEW IF EXISTS klines_1w;
			DROP MATERIALIZED VIEW IF EXISTS klines_1h;
			DROP MATERIALIZED VIEW IF EXISTS klines_1m;
		`,
	},
	{
		name: "drop tata_prices",
		sql:  `DROP TABLE IF EXISTS tata_prices CASCADE`,
	},
	{
		// TimescaleDB hypertable for raw price-tick data.
		// One row per individual trade; market identifies the trading pair.
		name: "create tata_prices",
		sql: `
			CREATE TABLE tata_prices (
				time    TIMESTAMPTZ      NOT NULL,
				price   DOUBLE PRECISION NOT NULL,
				volume  DOUBLE PRECISION NOT NULL DEFAULT 0,
				market  VARCHAR(20)      NOT NULL
			)
		`,
	},
	{
		name: "create hypertable",
		sql:  `SELECT create_hypertable('tata_prices', 'time', if_not_exists => TRUE)`,
	},
	{
		// 1-minute candles.  Columns must match api/handler_klines.go SELECT list.
		name: "create klines_1m",
		sql: `
			CREATE MATERIALIZED VIEW klines_1m AS
			SELECT
				time_bucket('1 minute', time)  AS bucket,
				time_bucket('1 minute', time)  AS start,
				first(price, time)             AS open,
				max(price)                     AS high,
				min(price)                     AS low,
				last(price, time)              AS close,
				sum(volume)::float8            AS volume,
				sum(price * volume)::float8    AS quote_volume,
				count(*)::int8                 AS trades,
				market
			FROM tata_prices
			GROUP BY bucket, market
		`,
	},
	{
		name: "create klines_1h",
		sql: `
			CREATE MATERIALIZED VIEW klines_1h AS
			SELECT
				time_bucket('1 hour', time)    AS bucket,
				time_bucket('1 hour', time)    AS start,
				first(price, time)             AS open,
				max(price)                     AS high,
				min(price)                     AS low,
				last(price, time)              AS close,
				sum(volume)::float8            AS volume,
				sum(price * volume)::float8    AS quote_volume,
				count(*)::int8                 AS trades,
				market
			FROM tata_prices
			GROUP BY bucket, market
		`,
	},
	{
		name: "create klines_1w",
		sql: `
			CREATE MATERIALIZED VIEW klines_1w AS
			SELECT
				time_bucket('1 week', time)    AS bucket,
				time_bucket('1 week', time)    AS start,
				first(price, time)             AS open,
				max(price)                     AS high,
				min(price)                     AS low,
				last(price, time)              AS close,
				sum(volume)::float8            AS volume,
				sum(price * volume)::float8    AS quote_volume,
				count(*)::int8                 AS trades,
				market
			FROM tata_prices
			GROUP BY bucket, market
		`,
	},
}

func main() {
	slog.SetDefault(slog.New(slog.NewTextHandler(os.Stdout, nil)))

	dsn := os.Getenv("DATABASE_URL")
	if dsn == "" {
		dsn = "postgres://your_user:your_password@localhost:5432/my_database"
		slog.Warn("DATABASE_URL not set, using default DSN")
	}

	ctx := context.Background()
	conn, err := pgx.Connect(ctx, dsn)
	if err != nil {
		slog.Error("Cannot connect to PostgreSQL", "error", err)
		os.Exit(1)
	}
	defer conn.Close(ctx)

	for _, s := range steps {
		slog.Info("Running step", "name", s.name)
		if _, err := conn.Exec(ctx, s.sql); err != nil {
			slog.Error("Step failed", "name", s.name, "error", err)
			os.Exit(1)
		}
	}

	slog.Info("Database initialised successfully")
}
