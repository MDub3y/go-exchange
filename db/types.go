package db

// rawMessage is used for lazy-parsing the Data field based on Type.
type rawMessage struct {
	Type string `json:"type"`
	Data []byte `json:"data"` // kept as raw JSON, parsed per type
}

// TradeData is the payload for TRADE_ADDED messages pushed by the engine.
type TradeData struct {
	ID            string `json:"id"`
	IsBuyerMaker  bool   `json:"isBuyerMaker"`
	Price         string `json:"price"`
	Quantity      string `json:"quantity"`
	QuoteQuantity string `json:"quoteQuantity"`
	Timestamp     int64  `json:"timestamp"` // Unix milliseconds
	Market        string `json:"market"`
}

// OrderUpdateData is the payload for ORDER_UPDATE messages pushed by the engine.
type OrderUpdateData struct {
	OrderId     string  `json:"orderId"`
	ExecutedQty float64 `json:"executedQty"`
	Market      string  `json:"market,omitempty"`
	Price       string  `json:"price,omitempty"`
	Quantity    string  `json:"quantity,omitempty"`
	Side        string  `json:"side,omitempty"`
}

const (
	MsgTradeAdded  = "TRADE_ADDED"
	MsgOrderUpdate = "ORDER_UPDATE"
)
