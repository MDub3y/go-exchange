package internal

import (
	"fmt"
	"strconv"
	"sync"
)

type Orderbook struct {
	Bids         []*Order `json:"bids"`
	Asks         []*Order `json:"asks"`
	BaseAsset    string   `json:"baseAsset"`
	QuoteAsset   string   `json:"quoteAsset"`
	LastTradeId  int      `json:"lastTradeId"`
	CurrentPrice float64  `json:"currentPrice"`
	mu           sync.RWMutex
}

func NewOrderbook(baseAsset string, bids []*Order, asks []*Order, lastTradeId int, currentPrice float64) *Orderbook {
	if bids == nil {
		bids = []*Order{}
	}
	if asks == nil {
		asks = []*Order{}
	}
	return &Orderbook{
		BaseAsset:    baseAsset,
		QuoteAsset:   BaseCurrency,
		Bids:         bids,
		Asks:         asks,
		LastTradeId:  lastTradeId,
		CurrentPrice: currentPrice,
	}
}

func (ob *Orderbook) Ticker() string {
	return fmt.Sprintf("%s_%s", ob.BaseAsset, ob.QuoteAsset)
}

func (ob *Orderbook) GetSnapshot() OrderbookSnapshot {
	ob.mu.RLock()
	defer ob.mu.RUnlock()
	return OrderbookSnapshot{
		BaseAsset:    ob.BaseAsset,
		Bids:         ob.Bids,
		Asks:         ob.Asks,
		LastTradeId:  ob.LastTradeId,
		CurrentPrice: ob.CurrentPrice,
	}
}

func (ob *Orderbook) AddOrder(order *Order) OrderExecutionResult {
	ob.mu.Lock()
	defer ob.mu.Unlock()

	if order.Side == "buy" {
		fills, executedQty := ob.matchBid(order)
		order.Filled = executedQty
		if executedQty < order.Quantity {
			ob.Bids = append(ob.Bids, order)
		}
		return OrderExecutionResult{ExecutedQty: executedQty, Fills: fills}
	}

	fills, executedQty := ob.matchAsk(order)
	order.Filled = executedQty
	if executedQty < order.Quantity {
		ob.Asks = append(ob.Asks, order)
	}
	return OrderExecutionResult{ExecutedQty: executedQty, Fills: fills}
}

// matchBid matches a buy order against existing asks. Caller must hold ob.mu write lock.
func (ob *Orderbook) matchBid(order *Order) ([]Fill, float64) {
	var fills []Fill
	executedQty := 0.0

	for _, ask := range ob.Asks {
		if executedQty >= order.Quantity {
			break
		}
		if ask.Price <= order.Price {
			filledQty := min(order.Quantity-executedQty, ask.Quantity)
			executedQty += filledQty
			ask.Filled += filledQty
			fills = append(fills, Fill{
				Price:         strconv.FormatFloat(ask.Price, 'f', -1, 64),
				Qty:           filledQty,
				TradeId:       ob.LastTradeId,
				OtherUserId:   ask.UserId,
				MarkerOrderId: ask.OrderId,
			})
			ob.LastTradeId++
		}
	}

	ob.Asks = filterFilled(ob.Asks)
	return fills, executedQty
}

// matchAsk matches a sell order against existing bids. Caller must hold ob.mu write lock.
func (ob *Orderbook) matchAsk(order *Order) ([]Fill, float64) {
	var fills []Fill
	executedQty := 0.0

	for _, bid := range ob.Bids {
		if executedQty >= order.Quantity {
			break
		}
		if bid.Price >= order.Price {
			amountRemaining := min(order.Quantity-executedQty, bid.Quantity)
			executedQty += amountRemaining
			bid.Filled += amountRemaining
			fills = append(fills, Fill{
				Price:         strconv.FormatFloat(bid.Price, 'f', -1, 64),
				Qty:           amountRemaining,
				TradeId:       ob.LastTradeId,
				OtherUserId:   bid.UserId,
				MarkerOrderId: bid.OrderId,
			})
			ob.LastTradeId++
		}
	}

	ob.Bids = filterFilled(ob.Bids)
	return fills, executedQty
}

func filterFilled(orders []*Order) []*Order {
	result := orders[:0]
	for _, o := range orders {
		if o.Filled < o.Quantity {
			result = append(result, o)
		}
	}
	return result
}

func (ob *Orderbook) GetDepth() DepthSnapshot {
	ob.mu.RLock()
	defer ob.mu.RUnlock()

	bidsObj := make(map[string]float64)
	asksObj := make(map[string]float64)

	for _, order := range ob.Bids {
		key := strconv.FormatFloat(order.Price, 'f', -1, 64)
		bidsObj[key] += order.Quantity
	}
	for _, order := range ob.Asks {
		key := strconv.FormatFloat(order.Price, 'f', -1, 64)
		asksObj[key] += order.Quantity
	}

	bids := make([][]string, 0, len(bidsObj))
	for price, qty := range bidsObj {
		bids = append(bids, []string{price, strconv.FormatFloat(qty, 'f', -1, 64)})
	}
	asks := make([][]string, 0, len(asksObj))
	for price, qty := range asksObj {
		asks = append(asks, []string{price, strconv.FormatFloat(qty, 'f', -1, 64)})
	}

	return DepthSnapshot{Bids: bids, Asks: asks}
}

func (ob *Orderbook) GetOpenOrders(userId string) []*Order {
	ob.mu.RLock()
	defer ob.mu.RUnlock()

	var orders []*Order
	for _, ask := range ob.Asks {
		if ask.UserId == userId {
			orders = append(orders, ask)
		}
	}
	for _, bid := range ob.Bids {
		if bid.UserId == userId {
			orders = append(orders, bid)
		}
	}
	return orders
}

func (ob *Orderbook) FindOrder(orderId string) *Order {
	ob.mu.RLock()
	defer ob.mu.RUnlock()

	for _, ask := range ob.Asks {
		if ask.OrderId == orderId {
			return ask
		}
	}
	for _, bid := range ob.Bids {
		if bid.OrderId == orderId {
			return bid
		}
	}
	return nil
}

func (ob *Orderbook) CancelBid(order *Order) (float64, bool) {
	ob.mu.Lock()
	defer ob.mu.Unlock()

	for i, bid := range ob.Bids {
		if bid.OrderId == order.OrderId {
			price := bid.Price
			ob.Bids = append(ob.Bids[:i], ob.Bids[i+1:]...)
			return price, true
		}
	}
	return 0, false
}

func (ob *Orderbook) CancelAsk(order *Order) (float64, bool) {
	ob.mu.Lock()
	defer ob.mu.Unlock()

	for i, ask := range ob.Asks {
		if ask.OrderId == order.OrderId {
			price := ask.Price
			ob.Asks = append(ob.Asks[:i], ob.Asks[i+1:]...)
			return price, true
		}
	}
	return 0, false
}
