package mm

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log/slog"
	"math/rand"
	"net/http"
	"sync"
	"time"
)

const (
	totalBids = 15
	totalAsks = 15
)

// OpenOrder is returned by GET /api/v1/order/open.
type OpenOrder struct {
	OrderId  string  `json:"orderId"`
	Price    float64 `json:"price"`
	Quantity float64 `json:"quantity"`
	Side     string  `json:"side"`
	UserId   string  `json:"userId"`
}

type createOrderReq struct {
	Market   string `json:"market"`
	Price    string `json:"price"`
	Quantity string `json:"quantity"`
	Side     string `json:"side"`
	UserId   string `json:"userId"`
}

type cancelOrderReq struct {
	OrderId string `json:"orderId"`
	Market  string `json:"market"`
}

// Maker is a simple market maker that keeps ~15 bids and ~15 asks around a
// randomly-drifting reference price. It cancels stale orders and replenishes
// the book every second.
type Maker struct {
	baseURL string
	market  string
	userId  string
	client  *http.Client
}

// New returns a Maker pointing at the given API server.
func New(baseURL, market, userId string) *Maker {
	return &Maker{
		baseURL: baseURL,
		market:  market,
		userId:  userId,
		client:  &http.Client{Timeout: 5 * time.Second},
	}
}

// Run blocks, ticking every second until ctx is cancelled.
func (m *Maker) Run(ctx context.Context) {
	slog.Info("Market maker started", "market", m.market, "userId", m.userId)

	for {
		if err := m.tick(ctx); err != nil {
			slog.Error("Market maker tick failed", "error", err)
		}

		select {
		case <-ctx.Done():
			slog.Info("Market maker stopped")
			return
		case <-time.After(time.Second):
		}
	}
}

func (m *Maker) tick(ctx context.Context) error {
	// Reference price drifts randomly between 1000 and 1010.
	price := 1000 + rand.Float64()*10

	openOrders, err := m.getOpenOrders(ctx)
	if err != nil {
		return fmt.Errorf("get open orders: %w", err)
	}

	var bids, asks []OpenOrder
	for _, o := range openOrders {
		switch o.Side {
		case "buy":
			bids = append(bids, o)
		case "sell":
			asks = append(asks, o)
		}
	}

	cancelledBids, err := m.cancelBidsAbove(ctx, openOrders, price)
	if err != nil {
		return fmt.Errorf("cancel bids: %w", err)
	}
	cancelledAsks, err := m.cancelAsksBelow(ctx, openOrders, price)
	if err != nil {
		return fmt.Errorf("cancel asks: %w", err)
	}

	bidsToAdd := totalBids - len(bids) - cancelledBids
	asksToAdd := totalAsks - len(asks) - cancelledAsks

	// Interleave bid/ask placement as in the original TS implementation.
	for bidsToAdd > 0 || asksToAdd > 0 {
		if bidsToAdd > 0 {
			bidPrice := fmt.Sprintf("%.1f", price-rand.Float64())
			if err := m.placeOrder(ctx, bidPrice, "1", "buy"); err != nil {
				return fmt.Errorf("place bid: %w", err)
			}
			bidsToAdd--
		}
		if asksToAdd > 0 {
			askPrice := fmt.Sprintf("%.1f", price+rand.Float64())
			if err := m.placeOrder(ctx, askPrice, "1", "sell"); err != nil {
				return fmt.Errorf("place ask: %w", err)
			}
			asksToAdd--
		}
	}

	return nil
}

// cancelBidsAbove cancels all buy orders priced above `price`, plus a random
// 10 % of remaining bids to simulate natural churn.
func (m *Maker) cancelBidsAbove(ctx context.Context, orders []OpenOrder, price float64) (int, error) {
	var toCancel []OpenOrder
	for _, o := range orders {
		if o.Side == "buy" && (o.Price > price || rand.Float64() < 0.1) {
			toCancel = append(toCancel, o)
		}
	}
	return m.cancelAll(ctx, toCancel)
}

// cancelAsksBelow cancels all sell orders priced below `price`, plus a random
// 50 % of remaining asks to simulate natural churn.
func (m *Maker) cancelAsksBelow(ctx context.Context, orders []OpenOrder, price float64) (int, error) {
	var toCancel []OpenOrder
	for _, o := range orders {
		if o.Side == "sell" && (o.Price < price || rand.Float64() < 0.5) {
			toCancel = append(toCancel, o)
		}
	}
	return m.cancelAll(ctx, toCancel)
}

// cancelAll cancels a list of orders concurrently (equivalent to Promise.all).
func (m *Maker) cancelAll(ctx context.Context, orders []OpenOrder) (int, error) {
	if len(orders) == 0 {
		return 0, nil
	}

	var (
		wg      sync.WaitGroup
		mu      sync.Mutex
		firstErr error
	)

	for _, o := range orders {
		wg.Add(1)
		go func(order OpenOrder) {
			defer wg.Done()
			if err := m.cancelOrder(ctx, order.OrderId); err != nil {
				slog.Warn("Failed to cancel order", "orderId", order.OrderId, "error", err)
				mu.Lock()
				if firstErr == nil {
					firstErr = err
				}
				mu.Unlock()
			}
		}(o)
	}

	wg.Wait()
	return len(orders), firstErr
}

// --- HTTP helpers ---

func (m *Maker) getOpenOrders(ctx context.Context) ([]OpenOrder, error) {
	url := fmt.Sprintf("%s/api/v1/order/open?userId=%s&market=%s", m.baseURL, m.userId, m.market)
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return nil, err
	}

	resp, err := m.client.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()

	var orders []OpenOrder
	if err := json.NewDecoder(resp.Body).Decode(&orders); err != nil {
		return nil, fmt.Errorf("decode open orders: %w", err)
	}
	return orders, nil
}

func (m *Maker) placeOrder(ctx context.Context, price, quantity, side string) error {
	body, _ := json.Marshal(createOrderReq{
		Market:   m.market,
		Price:    price,
		Quantity: quantity,
		Side:     side,
		UserId:   m.userId,
	})

	req, err := http.NewRequestWithContext(ctx, http.MethodPost,
		m.baseURL+"/api/v1/order", bytes.NewReader(body))
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/json")

	resp, err := m.client.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	io.Copy(io.Discard, resp.Body)
	return nil
}

func (m *Maker) cancelOrder(ctx context.Context, orderId string) error {
	body, _ := json.Marshal(cancelOrderReq{
		OrderId: orderId,
		Market:  m.market,
	})

	req, err := http.NewRequestWithContext(ctx, http.MethodDelete,
		m.baseURL+"/api/v1/order", bytes.NewReader(body))
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/json")

	resp, err := m.client.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	io.Copy(io.Discard, resp.Body)
	return nil
}
