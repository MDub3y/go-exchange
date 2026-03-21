# go-exchange

A production-grade cryptocurrency exchange built entirely in Go and Next.js. Features a real-time order-matching engine, REST + WebSocket API, TimescaleDB persistence, and a Backpack-style trading frontend.

---

## Architecture

```
┌─────────────┐   HTTP/REST    ┌────────────────────────────────────┐
│   Browser   │ ◄────────────► │          API Server (Gin)          │
│  (Next.js)  │                │  POST /order  GET /depth  /klines  │
│             │   WebSocket    │                                    │
│             │ ◄────────────► │        WebSocket Server            │
└─────────────┘                └─────────────┬──────────────────────┘
                                             │  Redis pub/sub + queues
                          ┌──────────────────┼──────────────────────┐
                          │                  │                      │
               ┌──────────▼────────┐  ┌──────▼──────┐   ┌──────────▼──────┐
               │  Matching Engine  │  │  DB Worker  │   │  Market Maker   │
               │  (in-memory OB)   │  │ TimescaleDB │   │  Smooth Ladder  │
               └───────────────────┘  └─────────────┘   └─────────────────┘
```

All services communicate through **Redis**:

| Channel / Queue | Purpose |
|---|---|
| `messages` | API → Engine request queue (LPUSH / BRPop) |
| `<clientId>` | Engine → API response (pub/sub, per-request) |
| `db_processor` | Engine → DB Worker trade/fill queue |
| `depth@<market>` | Engine → WebSocket clients (order book deltas) |
| `trade@<market>` | Engine → WebSocket clients (live fills) |

---

## Services

| Service | Entry point | Default port | Description |
|---|---|---|---|
| **engine** | `cmd/engine` | — | In-memory order matching engine; processes orders from Redis queue |
| **api** | `cmd/api` | `3000` | Gin HTTP server; REST endpoints for orders, depth, klines, tickers |
| **ws** | `cmd/ws` | `3001` | WebSocket server; fan-out Redis pub/sub to browser clients |
| **db** | `cmd/db` | — | DB worker; consumes fill events and writes to TimescaleDB |
| **mm** | `cmd/mm` | — | Smooth market maker; 10-level bid/ask ladder with delta management |
| **db-seed** | `cmd/db-seed` | — | One-shot schema setup (hypertable + kline views) |
| **frontend** | `frontend/` | `3000` | Next.js 14 trading UI |

---

## Project Structure

```
go-exchange/
│
├── cmd/                        # Binary entry points (one per service)
│   ├── api/main.go
│   ├── db/main.go
│   ├── db-seed/main.go
│   ├── engine/main.go
│   ├── mm/main.go
│   └── ws/main.go
│
├── internal/                   # Engine-only packages (not importable externally)
│   ├── engine.go               # Order matching engine, balance management, snapshots
│   ├── orderbook.go            # Per-market order book (bid/ask trees, fill logic)
│   ├── redis-manager.go        # Engine Redis singleton (BRPop, Publish, SendToApi)
│   └── types.go                # Shared types: Order, Fill, QueueMessage, snapshots
│
├── api/                        # HTTP API package
│   ├── server.go               # Gin app, CORS, request logger
│   ├── redis_manager.go        # subscribe-before-push SendAndAwait pattern
│   ├── handler_order.go        # POST/DELETE/GET /api/v1/order
│   ├── handler_depth.go        # GET /api/v1/depth
│   ├── handler_klines.go       # GET /api/v1/klines
│   ├── handler_tickers.go      # GET /api/v1/tickers
│   ├── handler_trades.go       # GET /api/v1/trades
│   ├── db.go                   # pgxpool connection
│   └── types.go                # API wire types
│
├── db/                         # DB worker package
│   ├── worker.go               # BRPop db_processor, insert trades
│   ├── postgres.go             # pgxpool helpers
│   └── types.go
│
├── ws/                         # WebSocket server package
│   ├── server.go               # http.Handler — upgrades connections
│   ├── user.go                 # Per-client read/write pump, sync.Once close
│   ├── user_manager.go         # Manages all connected clients
│   ├── subscription_manager.go # Redis pub/sub fan-out, per-channel ref-counting
│   └── types.go
│
├── mm/                         # Market maker package
│   └── maker.go                # 10-level smooth ladder, delta management, inventory bias
│
├── frontend/                   # Next.js 14 trading UI
│   ├── app/
│   │   ├── page.tsx            # Home: hero, market overview, markets table
│   │   └── spot/page.tsx       # Spot trading: 4-column Backpack layout
│   ├── components/
│   │   ├── navigation.tsx      # Fixed top nav with active route
│   │   ├── hero-section.tsx    # Auto-advancing carousel
│   │   ├── market-overview.tsx # New / Top Gainers / Popular grid
│   │   ├── trading-table.tsx   # Markets table with canvas sparklines
│   │   ├── trading-header.tsx  # Live price bar (mid-price from order book)
│   │   ├── trading-chart.tsx   # Candlestick chart (lightweight-charts)
│   │   ├── order-book.tsx      # Stable-keyed book; React.memo rows; CSS depth bars
│   │   ├── trades-list.tsx     # Live trade feed (WebSocket)
│   │   ├── trading-panel.tsx   # Buy/Sell order form → REST API
│   │   └── account-tabs.tsx    # Open orders with cancel
│   ├── hooks/
│   │   ├── useOrderBook.ts     # REST snapshot + WS delta merging
│   │   ├── useTrades.ts        # WS trade ring buffer
│   │   └── useKlines.ts        # REST klines with interval selector
│   ├── lib/
│   │   ├── api.ts              # Typed REST client
│   │   ├── websocket.ts        # WS singleton with exponential-backoff reconnect
│   │   └── constants.ts        # URLs, defaults
│   └── types/index.ts          # Shared TypeScript types
│
├── docker-compose.yml          # TimescaleDB (port 5433)
├── Makefile                    # build / run / test / lint targets
└── start.sh                    # One-command full-stack startup
```

---

## Quick Start

### Prerequisites

| Tool | Version |
|---|---|
| Go | 1.22+ |
| Node.js | 18+ |
| Docker Desktop | any recent |
| Redis | running on `localhost:6379` |

### 1 — Infrastructure

```bash
# Start TimescaleDB (Redis is assumed already running on :6379)
docker compose up -d

# Seed the schema (run once per environment)
DATABASE_URL="postgres://postgres:postgres@localhost:5433/exchange?sslmode=disable" \
  go run ./cmd/db-seed
```

### 2 — Build

```bash
make build          # compiles all 5 binaries into ./bin/
```

### 3 — Run each service

Open a terminal per service, or use the one-command script:

```bash
./start.sh          # starts all services + frontend
```

Or manually (in order):

```bash
# Terminal 1 — Engine
REDIS_URL=localhost:6379 ./bin/engine

# Terminal 2 — DB Worker
REDIS_URL=localhost:6379 \
DATABASE_URL="postgres://postgres:postgres@localhost:5433/exchange?sslmode=disable" \
  ./bin/db

# Terminal 3 — REST API
REDIS_URL=localhost:6379 \
DATABASE_URL="postgres://postgres:postgres@localhost:5433/exchange?sslmode=disable" \
PORT=3000 GIN_MODE=release \
  ./bin/api

# Terminal 4 — WebSocket Server
REDIS_URL=localhost:6379 WS_PORT=3001 ./bin/ws

# Terminal 5 — Market Maker
REDIS_URL=localhost:6379 API_URL=http://localhost:3000 \
MARKET=TATA_INR USER_ID=5 \
  ./bin/mm

# Terminal 6 — Frontend
cd frontend && npm install && npm run dev
```

Frontend: **http://localhost:3000**
Spot trading: **http://localhost:3000/spot**

---

## Environment Variables

| Variable | Default | Description |
|---|---|---|
| `REDIS_URL` | `localhost:6379` | Redis address |
| `REDIS_PASSWORD` | _(empty)_ | Redis password |
| `DATABASE_URL` | dev DSN | PostgreSQL connection string |
| `PORT` | `3000` | HTTP API port |
| `WS_PORT` | `3001` | WebSocket server port |
| `API_URL` | `http://localhost:3000` | Market maker API base URL |
| `MARKET` | `TATA_INR` | Market maker trading pair |
| `USER_ID` | `5` | Market maker user ID |
| `GIN_MODE` | `release` | Gin log mode (`debug` / `release`) |
| `WITH_SNAPSHOT` | _(disabled)_ | Path to engine snapshot file |

---

## REST API

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/v1/order` | Place a limit order |
| `DELETE` | `/api/v1/order` | Cancel an order |
| `GET` | `/api/v1/order/open` | Get open orders for a user |
| `GET` | `/api/v1/depth` | Current order book depth |
| `GET` | `/api/v1/klines` | OHLCV candlestick data |
| `GET` | `/api/v1/tickers` | 24 h ticker stats |
| `GET` | `/api/v1/trades` | Recent trades |

### Place order

```bash
curl -X POST http://localhost:3000/api/v1/order \
  -H "Content-Type: application/json" \
  -d '{"market":"TATA_INR","price":"1000.0","quantity":"1","side":"buy","userId":"1"}'
```

### Order book depth

```bash
curl "http://localhost:3000/api/v1/depth?symbol=TATA_INR"
```

### Klines (1 min, last hour)

```bash
curl "http://localhost:3000/api/v1/klines?market=TATA_INR&interval=1m\
&startTime=$(date -d '1 hour ago' +%s)&endTime=$(date +%s)"
```

---

## WebSocket

Connect to `ws://localhost:3001` and send:

```json
{ "method": "SUBSCRIBE", "params": ["depth@TATA_INR", "trade@TATA_INR"] }
```

**Depth update payload:**
```json
{ "stream": "depth@TATA_INR", "data": { "e": "depth", "b": [["999.9","2"]], "a": [["1000.1","0"]] } }
```
A quantity of `"0"` means remove that price level.

**Trade payload:**
```json
{ "stream": "trade@TATA_INR", "data": { "e": "trade", "p": "1000.0", "q": "1", "m": false, "t": 1711000000000 } }
```

---

## Market Maker

The market maker maintains a **10-level smooth ladder** on each side:

- **Level spread**: starts at 0.2%, widens by 0.1% per level (level 10 = 1.1%)
- **Size scaling**: level `i` carries `0.5 × (i+1)` qty — deeper levels are larger
- **Delta management**: orders are only replaced when price drift exceeds **0.05%** — no constant churn
- **Inventory bias**: `adjustedMid = mid − inventory × 0.05` — long position lowers the ladder, attracting sellers

To wire a live price feed, replace `midPrice()` in `mm/maker.go` with an HTTP fetch from Binance or CoinGecko.

---

## Development

```bash
make test           # run test suite
make test-race      # run with race detector
make fmt            # gofmt all packages
make vet            # go vet all packages
make lint           # golangci-lint (requires: go install github.com/golangci/golangci-lint/cmd/golangci-lint@latest)
make check          # fmt + vet + tidy in one shot
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| Matching engine | Go — in-memory red-black style order book, snapshot persistence |
| Message bus | Redis pub/sub + LPUSH/BRPop queues |
| REST API | Go + Gin |
| WebSocket | Go + gorilla/websocket |
| Time-series DB | TimescaleDB (PostgreSQL) — hypertable + continuous aggregate kline views |
| Frontend | Next.js 14, TypeScript, Tailwind CSS |
| Charting | lightweight-charts |
| Real-time | Custom WS singleton with exponential-backoff reconnect, delta-based order book |
