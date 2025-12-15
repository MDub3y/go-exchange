package main

import "encoding/json"

const (
	TradeAdded    = "TRADE_ADDED"
	OrderUpdate   = "ORDER_UPDATE"
	CreateOrder   = "CREATE_ORDER"
	CancelOrder   = "CANCEL_ORDER"
	OnRamp        = "ON_RAMP"
	GetDepth      = "GET_DEPTH"
	GetOpenOrders = "GET_OPEN_ORDERS"
)

// Redis db message
type DbMessage struct {
	Type string      `json:"type"`
	Data interface{} `json:"data"`
}

type DbTradeData struct {
	ID            string `json:"id"`
	IsBuyerMaker  bool   `json:"isBuyerMaker"`
	Price         string `json:"price"`
	Quantity      string `json:"quantity"`
	QuoteQuantity string `json:"quoteQuantity"`
	Timestamp     int64  `json:"timestamp"`
	Market        string `json:"market"`
}

type DbOrderData struct {
	OrderId     string  `json:"orderId`
	ExecutedQty float64 `json:"executedQty"`
	Market      string  `json:"market,omitempty"`
	Price       string  `json:"price,omitempty"`
	Quantity    string  `json:"quantity,omitempty"`
	Side        string  `json:"side,omitempty"`
}

// websocket message (to pubsub)
type WsMessage struct {
	Stream string      `json:"stream"`
	Data   interface{} `json:"data"`
}

type WsTradeData struct {
	E string `json:"e"` // "trade"
	T int    `json:"t"` // Trade ID
	M bool   `json:"m"` // Is Buyer Maker
	P string `json:"p"` // Price
	Q string `json:"q"` // Quantity
	S string `json:"s"` // Symbol
}

type WsDepthData struct {
	E string     `json:"e"`           /// "depth"
	B [][]string `json:"b,omitempty"` // Bids
	A [][]string `json:"a,omitempty"` // Asks
}

type WsTickerData struct {
	E    string `json:"e"` // "ticker"
	ID   int    `json:"id"`
	S    string `json:"s,omitempty"`
	C    string `json:"c,omitempty"`
	H    string `json:"h,omitempty"`
	L    string `json:"l,omitempty"`
	V    string `json:"v,omitempty"`
	BigV string `json:"V,omitempty"`
}

// Api message (to client id)
type MessageToApi struct {
	Type    string      `json:"type"`
	Payload interface{} `json:"payload"`
}

type OrderPlacedPayload struct {
	OrderId     string        `json:"orderId"`
	ExecutedQty float64       `json:"executedQty"`
	Fills       []FillPayload `json:"fills"`
}

type FillPayload struct {
	Price   string  `json:"price"`
	Qty     float64 `json:"qty"`
	TradeId int     `json:"tradeId"`
}

type OrderCancelledPayload struct {
	OrderId      string  `json:"orderId"`
	ExecutedQty  float64 `json:"executedQty"`
	RemainingQty float64 `json:"remainingQty"`
}

type DepthPayload struct {
	Bids [][]string `json:"bids"`
	Asks [][]string `json:"asks"`
}

// message from queue
type MessageFromApi struct {
	Type     string          `json:"type"`
	Data     json.RawMessage `json:"data"`     // Delay parsing until we know the Type
	ClientId string          `json:"clientId"` // Assuming the queuing service attaches this
}

type CreateOrderData struct {
	Market   string `json:"market"`
	Price    string `json:"price"`
	Quantity string `json:"quantity"`
	Side     string `json:"side"`
	UserId   string `json:"userId"`
}

type CancelOrderData struct {
	OrderId string `json:"orderId"`
	Market  string `json:"market"`
}

type GetOpenOrdersData struct {
	Market string `json:"market"`
	UserId string `json:"userId"`
}

type OnRampData struct {
	UserId string `json:"userId"`
	Amount string `json:"amount"`
}

type GetDepthData struct {
	Market string `json:"market"`
}
