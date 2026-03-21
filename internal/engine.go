package internal

import (
	"context"
	"encoding/json"
	"fmt"
	"log/slog"
	"math/rand"
	"os"
	"strconv"
	"strings"
	"sync"
	"time"
)

type Balance struct {
	Available float64 `json:"available"`
	Locked    float64 `json:"locked"`
}

type UserBalance map[string]*Balance

type Engine struct {
	orderbooks []*Orderbook
	balances   map[string]UserBalance
	redis      *RedisManager
	mu         sync.RWMutex
}

// NewEngine creates the engine, restoring state from snapshot if WITH_SNAPSHOT is set.
// The provided context controls the background snapshot goroutine lifetime.
func NewEngine(ctx context.Context, redis *RedisManager) *Engine {
	e := &Engine{
		orderbooks: make([]*Orderbook, 0),
		balances:   make(map[string]UserBalance),
		redis:      redis,
	}

	if os.Getenv("WITH_SNAPSHOT") != "" {
		if err := e.loadSnapshot(); err != nil {
			slog.Warn("Could not load snapshot, starting fresh", "error", err)
		}
	}

	if len(e.orderbooks) == 0 {
		e.orderbooks = append(e.orderbooks, NewOrderbook("TATA", nil, nil, 0, 0))
		e.setBaseBalances()
	}

	go e.runSnapshotLoop(ctx)

	return e
}

func (e *Engine) loadSnapshot() error {
	data, err := os.ReadFile("./snapshot.json")
	if err != nil {
		return err
	}
	var snap EngineSnapshot
	if err := json.Unmarshal(data, &snap); err != nil {
		return fmt.Errorf("parse snapshot: %w", err)
	}
	for _, s := range snap.Orderbooks {
		e.orderbooks = append(e.orderbooks, NewOrderbook(s.BaseAsset, s.Bids, s.Asks, s.LastTradeId, s.CurrentPrice))
	}
	e.balances = snap.Balances
	slog.Info("Snapshot loaded", "orderbooks", len(e.orderbooks))
	return nil
}

func (e *Engine) runSnapshotLoop(ctx context.Context) {
	ticker := time.NewTicker(3 * time.Second)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			e.saveSnapshot()
			slog.Info("Final snapshot saved")
			return
		case <-ticker.C:
			e.saveSnapshot()
		}
	}
}

func (e *Engine) saveSnapshot() {
	e.mu.RLock()
	snapshots := make([]OrderbookSnapshot, len(e.orderbooks))
	for i, ob := range e.orderbooks {
		snapshots[i] = ob.GetSnapshot()
	}
	balances := e.balances
	e.mu.RUnlock()

	data, err := json.Marshal(EngineSnapshot{Orderbooks: snapshots, Balances: balances})
	if err != nil {
		slog.Error("Failed to marshal snapshot", "error", err)
		return
	}
	if err := os.WriteFile("./snapshot.json", data, 0644); err != nil {
		slog.Error("Failed to write snapshot", "error", err)
	}
}

// Process dispatches a single message from the queue to the appropriate handler.
func (e *Engine) Process(clientId string, msg MessageFromApi) {
	switch msg.Type {
	case CreateOrder:
		e.handleCreateOrder(clientId, msg.Data)
	case CancelOrder:
		e.handleCancelOrder(clientId, msg.Data)
	case GetOpenOrders:
		e.handleGetOpenOrders(clientId, msg.Data)
	case OnRamp:
		e.handleOnRamp(msg.Data)
	case GetDepth:
		e.handleGetDepth(clientId, msg.Data)
	default:
		slog.Warn("Unknown message type", "type", msg.Type)
	}
}

func (e *Engine) handleCreateOrder(clientId string, raw json.RawMessage) {
	var data CreateOrderData
	if err := json.Unmarshal(raw, &data); err != nil {
		slog.Error("Failed to parse CreateOrderData", "error", err)
		e.sendCancelled(clientId, "")
		return
	}

	result, err := e.createOrder(data.Market, data.Price, data.Quantity, data.Side, data.UserId)
	if err != nil {
		slog.Warn("Order rejected", "market", data.Market, "userId", data.UserId, "error", err)
		e.sendCancelled(clientId, "")
		return
	}

	fills := make([]FillPayload, len(result.Fills))
	for i, f := range result.Fills {
		fills[i] = FillPayload{Price: f.Price, Qty: f.Qty, TradeId: f.TradeId}
	}
	e.redis.SendToApi(clientId, MessageToApi{
		Type: "ORDER_PLACED",
		Payload: OrderPlacedPayload{
			OrderId:     result.OrderId,
			ExecutedQty: result.ExecutedQty,
			Fills:       fills,
		},
	})
}

func (e *Engine) handleCancelOrder(clientId string, raw json.RawMessage) {
	var data CancelOrderData
	if err := json.Unmarshal(raw, &data); err != nil {
		slog.Error("Failed to parse CancelOrderData", "error", err)
		return
	}

	ob := e.findOrderbook(data.Market)
	if ob == nil {
		slog.Warn("Orderbook not found for cancel", "market", data.Market)
		return
	}
	quoteAsset := strings.Split(data.Market, "_")[1]

	order := ob.FindOrder(data.OrderId)
	if order == nil {
		slog.Warn("Order not found for cancel", "orderId", data.OrderId)
		return
	}

	if order.Side == "buy" {
		price, ok := ob.CancelBid(order)
		if ok {
			refund := (order.Quantity - order.Filled) * order.Price
			e.mu.Lock()
			if ub := e.balances[order.UserId]; ub != nil {
				if bal := ub[BaseCurrency]; bal != nil {
					bal.Available += refund
					bal.Locked -= refund
				}
			}
			e.mu.Unlock()
			e.sendUpdatedDepthAt(strconv.FormatFloat(price, 'f', -1, 64), data.Market)
		}
	} else {
		price, ok := ob.CancelAsk(order)
		if ok {
			refund := order.Quantity - order.Filled
			e.mu.Lock()
			if ub := e.balances[order.UserId]; ub != nil {
				if bal := ub[quoteAsset]; bal != nil {
					bal.Available += refund
					bal.Locked -= refund
				}
			}
			e.mu.Unlock()
			e.sendUpdatedDepthAt(strconv.FormatFloat(price, 'f', -1, 64), data.Market)
		}
	}

	e.redis.SendToApi(clientId, MessageToApi{
		Type:    "ORDER_CANCELLED",
		Payload: OrderCancelledPayload{OrderId: data.OrderId},
	})
}

func (e *Engine) handleGetOpenOrders(clientId string, raw json.RawMessage) {
	var data GetOpenOrdersData
	if err := json.Unmarshal(raw, &data); err != nil {
		slog.Error("Failed to parse GetOpenOrdersData", "error", err)
		return
	}
	ob := e.findOrderbook(data.Market)
	if ob == nil {
		slog.Warn("Orderbook not found", "market", data.Market)
		return
	}
	e.redis.SendToApi(clientId, MessageToApi{
		Type:    "OPEN_ORDERS",
		Payload: ob.GetOpenOrders(data.UserId),
	})
}

func (e *Engine) handleOnRamp(raw json.RawMessage) {
	var data OnRampData
	if err := json.Unmarshal(raw, &data); err != nil {
		slog.Error("Failed to parse OnRampData", "error", err)
		return
	}
	amount, err := strconv.ParseFloat(data.Amount, 64)
	if err != nil {
		slog.Error("Invalid on-ramp amount", "amount", data.Amount, "error", err)
		return
	}
	e.onRamp(data.UserId, amount)
}

func (e *Engine) handleGetDepth(clientId string, raw json.RawMessage) {
	var data GetDepthData
	if err := json.Unmarshal(raw, &data); err != nil {
		slog.Error("Failed to parse GetDepthData", "error", err)
		return
	}
	ob := e.findOrderbook(data.Market)
	if ob == nil {
		e.redis.SendToApi(clientId, MessageToApi{
			Type:    "DEPTH",
			Payload: DepthPayload{Bids: [][]string{}, Asks: [][]string{}},
		})
		return
	}
	depth := ob.GetDepth()
	e.redis.SendToApi(clientId, MessageToApi{
		Type:    "DEPTH",
		Payload: DepthPayload{Bids: depth.Bids, Asks: depth.Asks},
	})
}

// AddOrderbook registers a new orderbook with the engine.
func (e *Engine) AddOrderbook(ob *Orderbook) {
	e.mu.Lock()
	defer e.mu.Unlock()
	e.orderbooks = append(e.orderbooks, ob)
}

func (e *Engine) findOrderbook(market string) *Orderbook {
	for _, ob := range e.orderbooks {
		if ob.Ticker() == market {
			return ob
		}
	}
	return nil
}

func (e *Engine) createOrder(market, price, quantity, side, userId string) (OrderExecutionResult, error) {
	ob := e.findOrderbook(market)
	if ob == nil {
		return OrderExecutionResult{}, fmt.Errorf("no orderbook for market %s", market)
	}

	parts := strings.SplitN(market, "_", 2)
	if len(parts) != 2 {
		return OrderExecutionResult{}, fmt.Errorf("invalid market format: %s", market)
	}
	baseAsset, quoteAsset := parts[0], parts[1]

	priceF, err := strconv.ParseFloat(price, 64)
	if err != nil {
		return OrderExecutionResult{}, fmt.Errorf("invalid price: %s", price)
	}
	qtyF, err := strconv.ParseFloat(quantity, 64)
	if err != nil {
		return OrderExecutionResult{}, fmt.Errorf("invalid quantity: %s", quantity)
	}

	if err := e.checkAndLockFunds(baseAsset, quoteAsset, side, userId, priceF, qtyF); err != nil {
		return OrderExecutionResult{}, err
	}

	order := &Order{
		Price:    priceF,
		Quantity: qtyF,
		OrderId:  generateOrderId(),
		Side:     side,
		UserId:   userId,
	}

	result := ob.AddOrder(order)
	result.OrderId = order.OrderId

	e.updateBalance(userId, baseAsset, quoteAsset, side, result.Fills)
	e.pushDbTrades(result.Fills, market, userId)
	e.pushDbOrders(order, result.ExecutedQty, result.Fills, market)
	e.publishDepthUpdate(result.Fills, price, side, market)
	e.publishTradeUpdate(result.Fills, userId, market)

	return result, nil
}

func (e *Engine) checkAndLockFunds(baseAsset, quoteAsset, side, userId string, price, qty float64) error {
	e.mu.Lock()
	defer e.mu.Unlock()

	ub, ok := e.balances[userId]
	if !ok {
		return fmt.Errorf("user %s not found", userId)
	}

	if side == "buy" {
		required := qty * price
		bal := ub[quoteAsset]
		if bal == nil || bal.Available < required {
			return fmt.Errorf("insufficient %s balance", quoteAsset)
		}
		bal.Available -= required
		bal.Locked += required
	} else {
		bal := ub[baseAsset]
		if bal == nil || bal.Available < qty {
			return fmt.Errorf("insufficient %s balance", baseAsset)
		}
		bal.Available -= qty
		bal.Locked += qty
	}
	return nil
}

func (e *Engine) updateBalance(userId, baseAsset, quoteAsset, side string, fills []Fill) {
	e.mu.Lock()
	defer e.mu.Unlock()

	for _, fill := range fills {
		fillPrice, _ := strconv.ParseFloat(fill.Price, 64)
		fillValue := fill.Qty * fillPrice

		if side == "buy" {
			// Seller (otherUser): receives quoteAsset, releases baseAsset lock
			if ub := e.balances[fill.OtherUserId]; ub != nil {
				if bal := ub[quoteAsset]; bal != nil {
					bal.Available += fillValue
				}
				if bal := ub[baseAsset]; bal != nil {
					bal.Locked -= fill.Qty
				}
			}
			// Buyer (userId): releases quoteAsset lock, receives baseAsset
			if ub := e.balances[userId]; ub != nil {
				if bal := ub[quoteAsset]; bal != nil {
					bal.Locked -= fillValue
				}
				if bal := ub[baseAsset]; bal != nil {
					bal.Available += fill.Qty
				}
			}
		} else {
			// Buyer (otherUser): releases quoteAsset lock, receives baseAsset
			if ub := e.balances[fill.OtherUserId]; ub != nil {
				if bal := ub[quoteAsset]; bal != nil {
					bal.Locked -= fillValue
				}
				if bal := ub[baseAsset]; bal != nil {
					bal.Available += fill.Qty
				}
			}
			// Seller (userId): receives quoteAsset, releases baseAsset lock
			if ub := e.balances[userId]; ub != nil {
				if bal := ub[quoteAsset]; bal != nil {
					bal.Available += fillValue
				}
				if bal := ub[baseAsset]; bal != nil {
					bal.Locked -= fill.Qty
				}
			}
		}
	}
}

func (e *Engine) pushDbOrders(order *Order, executedQty float64, fills []Fill, market string) {
	e.redis.PushMessage(DbMessage{
		Type: OrderUpdate,
		Data: DbOrderData{
			OrderId:     order.OrderId,
			ExecutedQty: executedQty,
			Market:      market,
			Price:       strconv.FormatFloat(order.Price, 'f', -1, 64),
			Quantity:    strconv.FormatFloat(order.Quantity, 'f', -1, 64),
			Side:        order.Side,
		},
	})
	for _, fill := range fills {
		e.redis.PushMessage(DbMessage{
			Type: OrderUpdate,
			Data: DbOrderData{
				OrderId:     fill.MarkerOrderId,
				ExecutedQty: fill.Qty,
			},
		})
	}
}

func (e *Engine) pushDbTrades(fills []Fill, market, userId string) {
	for _, fill := range fills {
		fillPrice, _ := strconv.ParseFloat(fill.Price, 64)
		e.redis.PushMessage(DbMessage{
			Type: TradeAdded,
			Data: DbTradeData{
				Market:        market,
				ID:            strconv.Itoa(fill.TradeId),
				IsBuyerMaker:  fill.OtherUserId == userId,
				Price:         fill.Price,
				Quantity:      strconv.FormatFloat(fill.Qty, 'f', -1, 64),
				QuoteQuantity: strconv.FormatFloat(fill.Qty*fillPrice, 'f', -1, 64),
				Timestamp:     time.Now().UnixMilli(),
			},
		})
	}
}

func (e *Engine) publishTradeUpdate(fills []Fill, userId, market string) {
	stream := fmt.Sprintf("trade@%s", market)
	for _, fill := range fills {
		e.redis.PublishMessage(stream, WsMessage{
			Stream: stream,
			Data: WsTradeData{
				E: "trade",
				T: fill.TradeId,
				M: fill.OtherUserId == userId,
				P: fill.Price,
				Q: strconv.FormatFloat(fill.Qty, 'f', -1, 64),
				S: market,
			},
		})
	}
}

func (e *Engine) publishDepthUpdate(fills []Fill, price, side, market string) {
	ob := e.findOrderbook(market)
	if ob == nil {
		return
	}
	depth := ob.GetDepth()
	stream := fmt.Sprintf("depth@%s", market)

	fillPrices := make(map[string]bool, len(fills))
	for _, f := range fills {
		fillPrices[f.Price] = true
	}

	var wsMsg WsMessage
	if side == "buy" {
		wsMsg = WsMessage{
			Stream: stream,
			Data: WsDepthData{
				E: "depth",
				A: filterByPriceSet(depth.Asks, fillPrices),
				B: findEntry(depth.Bids, price),
			},
		}
	} else {
		wsMsg = WsMessage{
			Stream: stream,
			Data: WsDepthData{
				E: "depth",
				A: findEntry(depth.Asks, price),
				B: filterByPriceSet(depth.Bids, fillPrices),
			},
		}
	}
	e.redis.PublishMessage(stream, wsMsg)
}

func (e *Engine) sendUpdatedDepthAt(price, market string) {
	ob := e.findOrderbook(market)
	if ob == nil {
		return
	}
	depth := ob.GetDepth()
	stream := fmt.Sprintf("depth@%s", market)

	updatedBids := filterByPrice(depth.Bids, price)
	if len(updatedBids) == 0 {
		updatedBids = [][]string{{price, "0"}}
	}
	updatedAsks := filterByPrice(depth.Asks, price)
	if len(updatedAsks) == 0 {
		updatedAsks = [][]string{{price, "0"}}
	}

	e.redis.PublishMessage(stream, WsMessage{
		Stream: stream,
		Data:   WsDepthData{E: "depth", B: updatedBids, A: updatedAsks},
	})
}

func (e *Engine) onRamp(userId string, amount float64) {
	e.mu.Lock()
	defer e.mu.Unlock()

	ub, exists := e.balances[userId]
	if !exists {
		e.balances[userId] = UserBalance{
			BaseCurrency: &Balance{Available: amount},
		}
		return
	}
	if bal := ub[BaseCurrency]; bal != nil {
		bal.Available += amount
	} else {
		ub[BaseCurrency] = &Balance{Available: amount}
	}
}

func (e *Engine) setBaseBalances() {
	for _, uid := range []string{"1", "2", "5"} {
		e.balances[uid] = UserBalance{
			BaseCurrency: &Balance{Available: 10_000_000},
			"TATA":       &Balance{Available: 10_000_000},
		}
	}
}

func (e *Engine) sendCancelled(clientId, orderId string) {
	e.redis.SendToApi(clientId, MessageToApi{
		Type:    "ORDER_CANCELLED",
		Payload: OrderCancelledPayload{OrderId: orderId},
	})
}

// --- helpers ---

func filterByPrice(entries [][]string, price string) [][]string {
	var out [][]string
	for _, e := range entries {
		if e[0] == price {
			out = append(out, e)
		}
	}
	return out
}

func filterByPriceSet(entries [][]string, prices map[string]bool) [][]string {
	var out [][]string
	for _, e := range entries {
		if prices[e[0]] {
			out = append(out, e)
		}
	}
	return out
}

func findEntry(entries [][]string, price string) [][]string {
	for _, e := range entries {
		if e[0] == price {
			return [][]string{e}
		}
	}
	return [][]string{}
}

func generateOrderId() string {
	const chars = "abcdefghijklmnopqrstuvwxyz0123456789"
	b := make([]byte, 13)
	for i := range b {
		b[i] = chars[rand.Intn(len(chars))]
	}
	return string(b)
}
