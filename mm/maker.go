package mm

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log/slog"
	"math"
	"math/rand"
	"net/http"
	"sync"
	"time"
)

// ─── Strategy parameters ─────────────────────────────────────────────────────

const (
	// Ladder shape
	levels      = 10      // orders per side
	baseSpread  = 0.002   // 0.20% — tightest level spread
	levelStep   = 0.001   // 0.10% wider per level → level 10 sits at 1.1%

	// Size scaling: level 1 = baseQty, level N = baseQty * N
	baseQty = 0.5

	// Delta management: ignore price drift below this threshold to avoid churn
	updateThreshold = 0.0005 // 0.05%

	// Inventory bias: shift the mid-price by this much per unit of position
	biasStrength = 0.05

	// Tick size for price rounding
	tickSize = 0.1

	// Reference price drift speed (simulated — replace with real feed in prod)
	driftAmplitude = 5.0
	driftPeriod    = 60.0 // seconds
)

// ─── Types ───────────────────────────────────────────────────────────────────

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

// slot tracks an active order at a specific ladder position.
type slot struct {
	orderId string
	price   float64
}

// ─── Maker ───────────────────────────────────────────────────────────────────

// Maker is a level-based layering market maker. It maintains a stable "ladder"
// of bid and ask orders around an inventory-adjusted mid-price and only cancels
// or replaces orders that have drifted beyond updateThreshold — eliminating the
// constant delete-all / re-post churn of the naïve approach.
type Maker struct {
	baseURL string
	market  string
	userId  string
	client  *http.Client

	// activeBids[i] / activeAsks[i] hold the live order at ladder level i (0-based).
	// nil slot.orderId means the level is empty and needs a fresh order.
	activeBids [levels]slot
	activeAsks [levels]slot

	// Simulated inventory. Positive = long base asset, negative = short.
	// In production wire this to your actual filled-order feed.
	inventory float64

	// Simulated reference mid-price (sine-wave drift around a baseline).
	refPrice  float64
	startedAt time.Time
}

// New returns a smooth Maker.
func New(baseURL, market, userId string) *Maker {
	return &Maker{
		baseURL:   baseURL,
		market:    market,
		userId:    userId,
		client:    &http.Client{Timeout: 5 * time.Second},
		refPrice:  1000.0,
		startedAt: time.Now(),
	}
}

// Run blocks, ticking every 2 seconds until ctx is cancelled.
func (m *Maker) Run(ctx context.Context) {
	slog.Info("Smooth market maker started",
		"market", m.market,
		"userId", m.userId,
		"levels", levels,
		"baseSpread", baseSpread,
	)

	// On first tick, sync active slots from any existing open orders.
	m.syncFromExchange(ctx)

	ticker := time.NewTicker(2 * time.Second)
	defer ticker.Stop()

	for {
		select {
		case <-ctx.Done():
			slog.Info("Market maker stopped")
			return
		case <-ticker.C:
			if err := m.tick(ctx); err != nil {
				slog.Error("Market maker tick failed", "error", err)
			}
		}
	}
}

// ─── Core tick ───────────────────────────────────────────────────────────────

func (m *Maker) tick(ctx context.Context) error {
	mid := m.midPrice()

	// 1. Inventory bias: if long, push prices down to attract sellers.
	adjusted := mid - (m.inventory * biasStrength)

	// 2. Build the desired ladder.
	desiredBids, desiredAsks := m.buildLadder(adjusted)

	// 3. Diff desired vs active; cancel drifted levels, place missing levels.
	if err := m.reconcile(ctx, desiredBids, desiredAsks); err != nil {
		return err
	}

	slog.Info("Ladder tick",
		"mid", fmt.Sprintf("%.2f", mid),
		"adjusted", fmt.Sprintf("%.2f", adjusted),
		"inventory", fmt.Sprintf("%.2f", m.inventory),
	)
	return nil
}

// ─── Ladder construction ─────────────────────────────────────────────────────

// buildLadder returns the desired [levels]float64 price arrays for bids and asks.
// Level 0 is the tightest (closest to mid); level N-1 is the deepest.
func (m *Maker) buildLadder(mid float64) (bids [levels]float64, asks [levels]float64) {
	for i := 0; i < levels; i++ {
		spread := baseSpread + float64(i)*levelStep
		bids[i] = roundDown(mid*(1-spread), tickSize)
		asks[i] = roundUp(mid*(1+spread), tickSize)
	}
	return
}

// qty returns the order size for level i: deeper levels carry more size.
func qty(i int) string {
	return fmt.Sprintf("%.1f", baseQty*float64(i+1))
}

// ─── Reconcile ───────────────────────────────────────────────────────────────

// reconcile diffs the desired ladder against the active slots and performs the
// minimum necessary set of cancel + place operations.
func (m *Maker) reconcile(ctx context.Context, desiredBids, desiredAsks [levels]float64) error {
	var (
		toCancel []string
		toPlace  []func() error
	)

	for i := 0; i < levels; i++ {
		// --- Bids ---
		db := desiredBids[i]
		ab := &m.activeBids[i]
		if ab.orderId == "" {
			// Slot is empty — place immediately.
			level := i
			price := db
			toPlace = append(toPlace, func() error {
				return m.placeLevelOrder(ctx, level, price, "buy")
			})
		} else if hasDrifted(ab.price, db) {
			// Existing order is too far from desired price — replace it.
			toCancel = append(toCancel, ab.orderId)
			ab.orderId = "" // mark vacant
			level := i
			price := db
			toPlace = append(toPlace, func() error {
				return m.placeLevelOrder(ctx, level, price, "buy")
			})
		}
		// else: within threshold — leave the order alone.

		// --- Asks ---
		da := desiredAsks[i]
		aa := &m.activeAsks[i]
		if aa.orderId == "" {
			level := i
			price := da
			toPlace = append(toPlace, func() error {
				return m.placeLevelOrder(ctx, level, price, "sell")
			})
		} else if hasDrifted(aa.price, da) {
			toCancel = append(toCancel, aa.orderId)
			aa.orderId = ""
			level := i
			price := da
			toPlace = append(toPlace, func() error {
				return m.placeLevelOrder(ctx, level, price, "sell")
			})
		}
	}

	// Cancel drifted orders concurrently.
	if len(toCancel) > 0 {
		m.cancelBatch(ctx, toCancel)
	}

	// Place new/replacement orders sequentially to avoid hammering the engine.
	for _, fn := range toPlace {
		if err := fn(); err != nil {
			slog.Warn("Failed to place ladder order", "error", err)
		}
	}

	return nil
}

// placeLevelOrder places an order and records it in the active slot.
func (m *Maker) placeLevelOrder(ctx context.Context, level int, price float64, side string) error {
	priceStr := fmt.Sprintf("%.1f", price)
	orderId, err := m.placeOrderGetId(ctx, priceStr, qty(level), side)
	if err != nil {
		return err
	}

	if side == "buy" {
		m.activeBids[level] = slot{orderId: orderId, price: price}
	} else {
		m.activeAsks[level] = slot{orderId: orderId, price: price}
	}
	return nil
}

// ─── Drift detection ─────────────────────────────────────────────────────────

// hasDrifted returns true if the active price has moved more than updateThreshold
// relative to the desired price — meaning the order needs replacing.
func hasDrifted(activePrice, desiredPrice float64) bool {
	if activePrice == 0 {
		return true
	}
	return math.Abs(activePrice-desiredPrice)/activePrice > updateThreshold
}

// ─── Reference price ─────────────────────────────────────────────────────────

// midPrice returns a slowly drifting reference price (sine wave).
// In production replace this with a Binance/CoinGecko ticker fetch.
func (m *Maker) midPrice() float64 {
	elapsed := time.Since(m.startedAt).Seconds()
	drift := driftAmplitude * math.Sin(2*math.Pi*elapsed/driftPeriod)
	// Add tiny noise so consecutive candles have different OHLC values.
	noise := (rand.Float64() - 0.5) * 0.4
	return m.refPrice + drift + noise
}

// ─── Bootstrap: sync from exchange ───────────────────────────────────────────

// syncFromExchange fetches existing open orders and populates the active slots
// so we don't double-up on startup or after a crash restart.
func (m *Maker) syncFromExchange(ctx context.Context) {
	orders, err := m.getOpenOrders(ctx)
	if err != nil {
		slog.Warn("Could not sync open orders on startup", "error", err)
		return
	}

	// Cancel everything and start fresh — simpler than trying to match
	// arbitrary existing orders to specific ladder slots.
	if len(orders) > 0 {
		ids := make([]string, len(orders))
		for i, o := range orders {
			ids[i] = o.OrderId
		}
		m.cancelBatch(ctx, ids)
		slog.Info("Cancelled existing orders on startup", "count", len(orders))
	}
}

// ─── Rounding helpers ────────────────────────────────────────────────────────

func roundDown(price, tick float64) float64 {
	return math.Floor(price/tick) * tick
}

func roundUp(price, tick float64) float64 {
	return math.Ceil(price/tick) * tick
}

// ─── HTTP helpers ─────────────────────────────────────────────────────────────

type createOrderResp struct {
	OrderId string `json:"orderId"`
}

func (m *Maker) getOpenOrders(ctx context.Context) ([]OpenOrder, error) {
	url := fmt.Sprintf("%s/api/v1/order/open?userId=%s&market=%s",
		m.baseURL, m.userId, m.market)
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
	if orders == nil {
		return []OpenOrder{}, nil
	}
	return orders, nil
}

// placeOrderGetId places an order and returns the assigned orderId.
func (m *Maker) placeOrderGetId(ctx context.Context, price, quantity, side string) (string, error) {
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
		return "", err
	}
	req.Header.Set("Content-Type", "application/json")

	resp, err := m.client.Do(req)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()

	var result createOrderResp
	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		// Engine might not return an orderId for partial fills — not fatal.
		io.Copy(io.Discard, resp.Body)
		return "", nil
	}
	return result.OrderId, nil
}

// cancelBatch cancels a list of orders concurrently.
func (m *Maker) cancelBatch(ctx context.Context, orderIds []string) {
	var wg sync.WaitGroup
	for _, id := range orderIds {
		wg.Add(1)
		go func(oid string) {
			defer wg.Done()
			if err := m.cancelOrder(ctx, oid); err != nil {
				slog.Warn("Cancel failed", "orderId", oid, "error", err)
			}
		}(id)
	}
	wg.Wait()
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
