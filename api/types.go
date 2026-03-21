package api

import (
	"encoding/json"
	"time"
)

// Message type constants — must match the engine's constants.
const (
	TypeCreateOrder   = "CREATE_ORDER"
	TypeCancelOrder   = "CANCEL_ORDER"
	TypeOnRamp        = "ON_RAMP"
	TypeGetOpenOrders = "GET_OPEN_ORDERS"
	TypeGetDepth      = "GET_DEPTH"
)

// QueueMessage is the envelope pushed to the Redis "messages" queue.
// The engine destructures it as { clientId, message }.
type QueueMessage struct {
	ClientId string          `json:"clientId"`
	Message  MessageToEngine `json:"message"`
}

// MessageToEngine is the inner payload sent by the API to the engine.
type MessageToEngine struct {
	Type string      `json:"type"`
	Data interface{} `json:"data"`
}

// EngineResponse is the envelope the engine publishes back on the clientId channel.
type EngineResponse struct {
	Type    string          `json:"type"`
	Payload json.RawMessage `json:"payload"`
}

// --- HTTP request types ---

type CreateOrderRequest struct {
	Market   string `json:"market"   binding:"required"`
	Price    string `json:"price"    binding:"required"`
	Quantity string `json:"quantity" binding:"required"`
	Side     string `json:"side"     binding:"required,oneof=buy sell"`
	UserId   string `json:"userId"   binding:"required"`
}

type CancelOrderRequest struct {
	OrderId string `json:"orderId" binding:"required"`
	Market  string `json:"market"  binding:"required"`
}

// --- Kline / OHLCV ---

// Kline is scanned from the DB (via db tags) and serialised as JSON (via json tags).
// Numeric columns must be cast to float8 in the SQL query for pgx to scan into float64.
type Kline struct {
	End         time.Time `db:"bucket"       json:"end"`
	Open        float64   `db:"open"         json:"open"`
	High        float64   `db:"high"         json:"high"`
	Low         float64   `db:"low"          json:"low"`
	Close       float64   `db:"close"        json:"close"`
	Volume      float64   `db:"volume"       json:"volume"`
	QuoteVolume float64   `db:"quote_volume" json:"quoteVolume"`
	Start       time.Time `db:"start"        json:"start"`
	Trades      int64     `db:"trades"       json:"trades"`
}
