package internal

import "encoding/json"

const BaseCurrency = "INR"

const (
	TradeAdded    = "TRADE_ADDED"
	OrderUpdate   = "ORDER_UPDATE"
	CreateOrder   = "CREATE_ORDER"
	CancelOrder   = "CANCEL_ORDER"
	OnRamp        = "ON_RAMP"
	GetDepth      = "GET_DEPTH"
	GetOpenOrders = "GET_OPEN_ORDERS"
)

// QueueMessage is the envelope stored in the Redis "messages" queue.
// The API layer wraps each MessageFromApi with the originating clientId.
type QueueMessage struct {
	ClientId string         `json:"clientId"`
	Message  MessageFromApi `json:"message"`
}

// MessageFromApi is the inner payload sent by the API to the engine.
type MessageFromApi struct {
	Type string          `json:"type"`
	Data json.RawMessage `json:"data"` // parsed lazily based on Type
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

// --- Domain types ---

type Order struct {
	Price    float64 `json:"price"`
	Quantity float64 `json:"quantity"`
	OrderId  string  `json:"orderId"`
	Filled   float64 `json:"filled"`
	Side     string  `json:"side"` // "buy" | "sell"
	UserId   string  `json:"userId"`
}

type Fill struct {
	Price         string  `json:"price"`
	Qty           float64 `json:"qty"`
	TradeId       int     `json:"tradeId"`
	OtherUserId   string  `json:"otherUserId"`
	MarkerOrderId string  `json:"markerOrderId"`
}

type OrderExecutionResult struct {
	ExecutedQty float64 `json:"executedQty"`
	Fills       []Fill  `json:"fills"`
	OrderId     string  `json:"orderId,omitempty"`
}

// --- Orderbook snapshot (used for persistence) ---

type OrderbookSnapshot struct {
	BaseAsset    string   `json:"baseAsset"`
	Bids         []*Order `json:"bids"`
	Asks         []*Order `json:"asks"`
	LastTradeId  int      `json:"lastTradeId"`
	CurrentPrice float64  `json:"currentPrice"`
}

type EngineSnapshot struct {
	Orderbooks []OrderbookSnapshot    `json:"orderbooks"`
	Balances   map[string]UserBalance `json:"balances"`
}

type DepthSnapshot struct {
	Bids [][]string `json:"bids"`
	Asks [][]string `json:"asks"`
}

// --- Redis DB messages (pushed to "db_processor") ---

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
	OrderId     string  `json:"orderId"`
	ExecutedQty float64 `json:"executedQty"`
	Market      string  `json:"market,omitempty"`
	Price       string  `json:"price,omitempty"`
	Quantity    string  `json:"quantity,omitempty"`
	Side        string  `json:"side,omitempty"`
}

// --- WebSocket messages (published to pub/sub channels) ---

// WsMessage is the envelope published to WebSocket pub/sub channels.
type WsMessage struct {
	Stream string      `json:"stream"`
	Data   interface{} `json:"data"`
}

type WsTradeData struct {
	E string `json:"e"` // "trade"
	T int    `json:"t"` // trade ID
	M bool   `json:"m"` // is buyer maker
	P string `json:"p"` // price
	Q string `json:"q"` // quantity
	S string `json:"s"` // symbol
}

type WsDepthData struct {
	E string     `json:"e"`           // "depth"
	B [][]string `json:"b,omitempty"` // bids [price, qty][]
	A [][]string `json:"a,omitempty"` // asks [price, qty][]
}

type WsTickerData struct {
	E    string `json:"e"`         // "ticker"
	ID   int    `json:"id"`
	S    string `json:"s,omitempty"`
	C    string `json:"c,omitempty"`
	H    string `json:"h,omitempty"`
	L    string `json:"l,omitempty"`
	V    string `json:"v,omitempty"`
	BigV string `json:"V,omitempty"`
}

// --- API response messages (published to clientId channel) ---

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
