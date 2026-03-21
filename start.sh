#!/usr/bin/env bash
# start.sh — boots the full exchange stack
# Usage: ./start.sh
# Requires: Docker Desktop running, Go 1.22+, Node 18+

set -euo pipefail

export REDIS_URL="localhost:6379"
export DATABASE_URL="postgres://postgres:postgres@localhost:5433/exchange?sslmode=disable"
export PORT="3000"
export WS_PORT="3001"
export API_URL="http://localhost:3000"
export MARKET="TATA_INR"
export USER_ID="5"
export GIN_MODE="release"

LOGDIR="./logs"
mkdir -p "$LOGDIR"

log()  { echo -e "\033[1;36m[start]\033[0m $*"; }
ok()   { echo -e "\033[1;32m[ ok ]\033[0m $*"; }

# ── 1. Infrastructure ────────────────────────────────────────────────────────
log "Starting TimescaleDB via Docker Compose..."
docker compose up -d db

log "Waiting for TimescaleDB..."
until docker compose exec -T db pg_isready -U postgres -d exchange 2>/dev/null; do
  sleep 1
done
ok "TimescaleDB ready on :5433"

log "Checking Redis on :6379..."
until redis-cli -h localhost -p 6379 ping 2>/dev/null | grep -q PONG; do
  sleep 1
done
ok "Redis ready on :6379"

# ── 2. Build Go services ─────────────────────────────────────────────────────
log "Building Go binaries..."
make build
ok "Binaries built → ./bin/"

# ── 3. Seed DB (idempotent) ──────────────────────────────────────────────────
log "Seeding database schema..."
go run ./cmd/db-seed 2>&1 | tee "$LOGDIR/seed.log" || true
ok "Schema ready"

# ── 4. Launch Go microservices ───────────────────────────────────────────────
log "Starting engine..."
./bin/engine > "$LOGDIR/engine.log" 2>&1 &
ENGINE_PID=$!

log "Starting DB worker..."
./bin/db > "$LOGDIR/db.log" 2>&1 &
DB_PID=$!

log "Starting API server (port $PORT)..."
./bin/api > "$LOGDIR/api.log" 2>&1 &
API_PID=$!

log "Starting WebSocket server (port $WS_PORT)..."
./bin/ws > "$LOGDIR/ws.log" 2>&1 &
WS_PID=$!

sleep 2

log "Starting market maker..."
./bin/mm > "$LOGDIR/mm.log" 2>&1 &
MM_PID=$!

# ── 5. Frontend ──────────────────────────────────────────────────────────────
log "Starting Next.js frontend (port 3002)..."
cd frontend
PORT=3002 npm run dev > "../$LOGDIR/frontend.log" 2>&1 &
FRONTEND_PID=$!
cd ..

# ── 6. Summary ───────────────────────────────────────────────────────────────
echo ""
echo -e "\033[1;32m━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\033[0m"
echo -e "\033[1;32m  Exchange stack is live\033[0m"
echo -e "\033[1;32m━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\033[0m"
echo ""
echo "  Frontend    →  http://localhost:3002/trade/TATA_INR"
echo "  API         →  http://localhost:3000/api/v1"
echo "  WebSocket   →  ws://localhost:3001"
echo "  Redis       →  localhost:6379"
echo "  TimescaleDB →  localhost:5433  (postgres/postgres/exchange)"
echo ""
echo "  Logs → ./logs/{engine,db,api,ws,mm,frontend}.log"
echo ""
echo "  PIDs: engine=$ENGINE_PID  db=$DB_PID  api=$API_PID  ws=$WS_PID  mm=$MM_PID  frontend=$FRONTEND_PID"
echo ""
echo "  Press Ctrl+C to stop all services"
echo ""

# ── 7. Cleanup on exit ───────────────────────────────────────────────────────
cleanup() {
  echo ""
  log "Shutting down services..."
  kill $ENGINE_PID $DB_PID $API_PID $WS_PID $MM_PID $FRONTEND_PID 2>/dev/null || true
  docker compose stop
  ok "All services stopped."
}
trap cleanup INT TERM

wait $ENGINE_PID
