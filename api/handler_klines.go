package api

import (
	"fmt"
	"log/slog"
	"net/http"
	"strconv"
	"time"

	"github.com/gin-gonic/gin"
)

// validIntervals maps accepted interval strings to their TimescaleDB table names.
var validIntervals = map[string]string{
	"1m": "klines_1m",
	"1h": "klines_1h",
	"1w": "klines_1w",
}

// GET /api/v1/klines?market=TATA_INR&interval=1m&startTime=1700000000&endTime=1700003600
//
// startTime and endTime are Unix timestamps in seconds.
//
// The underlying TimescaleDB continuous aggregate tables are expected to have
// the following columns:
//
//	bucket        TIMESTAMPTZ  -- time bucket start (returned as JSON "end")
//	open          NUMERIC      -- cast to float8 in query
//	high          NUMERIC
//	low           NUMERIC
//	close         NUMERIC
//	volume        NUMERIC      -- base asset volume
//	quote_volume  NUMERIC      -- quote asset volume
//	start         TIMESTAMPTZ  -- candle open time (may equal bucket)
//	trades        BIGINT       -- number of trades
//	market        TEXT         -- trading pair, e.g. "TATA_INR"
func (a *App) handleKlines(c *gin.Context) {
	market := c.Query("market")
	interval := c.Query("interval")
	startStr := c.Query("startTime")
	endStr := c.Query("endTime")

	if market == "" || interval == "" || startStr == "" || endStr == "" {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": "market, interval, startTime, and endTime are required",
		})
		return
	}

	table, ok := validIntervals[interval]
	if !ok {
		c.JSON(http.StatusBadRequest, gin.H{
			"error": fmt.Sprintf("invalid interval %q, must be one of: 1m, 1h, 1w", interval),
		})
		return
	}

	startUnix, err := strconv.ParseInt(startStr, 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "startTime must be a Unix timestamp (seconds)"})
		return
	}
	endUnix, err := strconv.ParseInt(endStr, 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "endTime must be a Unix timestamp (seconds)"})
		return
	}
	startTime := time.Unix(startUnix, 0).UTC()
	endTime := time.Unix(endUnix, 0).UTC()

	// Table name is validated against the whitelist above — safe to interpolate.
	// Numeric columns are cast to float8 so pgx can scan them into float64 fields.
	query := fmt.Sprintf(`
		SELECT
			bucket,
			open::float8,
			high::float8,
			low::float8,
			close::float8,
			volume::float8,
			quote_volume::float8,
			start,
			trades::int8
		FROM %s
		WHERE market = $1
		  AND bucket >= $2
		  AND bucket <= $3
		ORDER BY bucket ASC
	`, table)

	rows, err := a.db.Pool.Query(c.Request.Context(), query, market, startTime, endTime)
	if err != nil {
		slog.Error("klines query failed", "table", table, "market", market, "error", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "database query failed"})
		return
	}
	defer rows.Close()

	var klines []Kline
	for rows.Next() {
		var k Kline
		if err := rows.Scan(
			&k.End,
			&k.Open,
			&k.High,
			&k.Low,
			&k.Close,
			&k.Volume,
			&k.QuoteVolume,
			&k.Start,
			&k.Trades,
		); err != nil {
			slog.Error("klines row scan failed", "error", err)
			c.JSON(http.StatusInternalServerError, gin.H{"error": "failed to read database results"})
			return
		}
		klines = append(klines, k)
	}
	if err := rows.Err(); err != nil {
		slog.Error("klines rows iteration error", "error", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "database error"})
		return
	}

	if klines == nil {
		klines = []Kline{} // return [] not null
	}

	c.JSON(http.StatusOK, klines)
}
