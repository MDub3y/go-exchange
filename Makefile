# ─────────────────────────────────────────────────────────────────────────────
#  go-exchange  –  Makefile
#
#  Usage:  make <target>
#  All run-* targets use `go run` (development).
#  All build-* targets produce lean binaries in ./bin/.
# ─────────────────────────────────────────────────────────────────────────────

MODULE  := go-exchange
BIN     := bin
GO      := go

# -trimpath  → reproducible builds, no local paths in stack traces
# -s -w      → strip symbol table + DWARF debug info (~30 % smaller)
LDFLAGS := -ldflags="-s -w" -trimpath

# Append .exe on Windows so the binaries are directly executable
ifeq ($(OS),Windows_NT)
EXT := .exe
else
EXT :=
endif

# ─── Phony targets ──────────────────────────────────────────────────────────

.PHONY: all build \
        build-api build-engine build-db build-ws build-mm \
        run-api run-engine run-db run-ws run-mm \
        seed \
        test test-race test-cover \
        fmt vet lint tidy check \
        clean help

# ─── Default ────────────────────────────────────────────────────────────────

.DEFAULT_GOAL := help

# ─────────────────────────────────────────────────────────────────────────────
#  BUILD
# ─────────────────────────────────────────────────────────────────────────────

all: build

## build          Build all service binaries into ./bin/
build: build-api build-engine build-db build-ws build-mm

## build-api      Build the HTTP API server binary
build-api:
	@mkdir -p $(BIN)
	@echo "  BUILD   api"
	@$(GO) build $(LDFLAGS) -o $(BIN)/api$(EXT) ./cmd/api

## build-engine   Build the order-matching engine binary
build-engine:
	@mkdir -p $(BIN)
	@echo "  BUILD   engine"
	@$(GO) build $(LDFLAGS) -o $(BIN)/engine$(EXT) ./cmd/engine

## build-db       Build the DB worker binary
build-db:
	@mkdir -p $(BIN)
	@echo "  BUILD   db"
	@$(GO) build $(LDFLAGS) -o $(BIN)/db$(EXT) ./cmd/db

## build-ws       Build the WebSocket server binary
build-ws:
	@mkdir -p $(BIN)
	@echo "  BUILD   ws"
	@$(GO) build $(LDFLAGS) -o $(BIN)/ws$(EXT) ./cmd/ws

## build-mm       Build the market maker binary
build-mm:
	@mkdir -p $(BIN)
	@echo "  BUILD   mm"
	@$(GO) build $(LDFLAGS) -o $(BIN)/mm$(EXT) ./cmd/mm

# ─────────────────────────────────────────────────────────────────────────────
#  RUN  (go run — hot-reload friendly, for development only)
# ─────────────────────────────────────────────────────────────────────────────

## run-api        Run the HTTP API server        (PORT, default 3000)
run-api:
	$(GO) run ./cmd/api

## run-engine     Run the order-matching engine
run-engine:
	$(GO) run ./cmd/engine

## run-db         Run the DB worker
run-db:
	$(GO) run ./cmd/db

## run-ws         Run the WebSocket server       (WS_PORT, default 3001)
run-ws:
	$(GO) run ./cmd/ws

## run-mm         Run the market maker
run-mm:
	$(GO) run ./cmd/mm

# ─────────────────────────────────────────────────────────────────────────────
#  DATABASE
# ─────────────────────────────────────────────────────────────────────────────

## seed           Initialise the TimescaleDB schema (run once per environment)
seed:
	$(GO) run ./cmd/db-seed

# ─────────────────────────────────────────────────────────────────────────────
#  QUALITY
# ─────────────────────────────────────────────────────────────────────────────

## test           Run the full test suite
test:
	$(GO) test ./...

## test-race      Run the test suite with the race detector
test-race:
	$(GO) test -race ./...

## test-cover     Run tests and open an HTML coverage report
test-cover:
	$(GO) test -coverprofile=coverage.out ./...
	$(GO) tool cover -html=coverage.out -o coverage.html
	@echo "  Coverage report → coverage.html"

## fmt            Format all Go source files
fmt:
	$(GO) fmt ./...

## vet            Run go vet on all packages
vet:
	$(GO) vet ./...

## tidy           Tidy go.mod and go.sum
tidy:
	$(GO) mod tidy

## lint           Run golangci-lint (install: go install github.com/golangci/golangci-lint/cmd/golangci-lint@latest)
lint:
	golangci-lint run ./...

## check          Run fmt + vet + tidy in one shot
check: fmt vet tidy

# ─────────────────────────────────────────────────────────────────────────────
#  MISC
# ─────────────────────────────────────────────────────────────────────────────

## clean          Remove the ./bin directory and coverage artifacts
clean:
	rm -rf $(BIN) coverage.out coverage.html

## help           Show this help message
help:
	@printf "\n  \033[1m%s\033[0m — available targets\n" "$(MODULE)"
	@printf "\n  \033[90mBUILD\033[0m\n"
	@grep -E '^## build'    $(MAKEFILE_LIST) | awk 'BEGIN{FS="## "}{printf "    \033[36m%-18s\033[0m %s\n", "", $$2}'
	@printf "\n  \033[90mRUN (development)\033[0m\n"
	@grep -E '^## run'      $(MAKEFILE_LIST) | awk 'BEGIN{FS="## "}{printf "    \033[36m%-18s\033[0m %s\n", "", $$2}'
	@printf "\n  \033[90mDATABASE\033[0m\n"
	@grep -E '^## seed'     $(MAKEFILE_LIST) | awk 'BEGIN{FS="## "}{printf "    \033[36m%-18s\033[0m %s\n", "", $$2}'
	@printf "\n  \033[90mQUALITY\033[0m\n"
	@grep -E '^## (test|fmt|vet|tidy|lint|check)' $(MAKEFILE_LIST) | awk 'BEGIN{FS="## "}{printf "    \033[36m%-18s\033[0m %s\n", "", $$2}'
	@printf "\n  \033[90mMISC\033[0m\n"
	@grep -E '^## (clean|help)' $(MAKEFILE_LIST) | awk 'BEGIN{FS="## "}{printf "    \033[36m%-18s\033[0m %s\n", "", $$2}'
	@printf "\n  \033[90mEnvironment variables\033[0m\n"
	@printf "    %-18s %s\n" "REDIS_URL"     "Redis address         (default: localhost:6379)"
	@printf "    %-18s %s\n" "REDIS_PASSWORD" "Redis password        (default: empty)"
	@printf "    %-18s %s\n" "DATABASE_URL"  "PostgreSQL DSN        (default: dev DSN)"
	@printf "    %-18s %s\n" "PORT"          "HTTP API port         (default: 3000)"
	@printf "    %-18s %s\n" "WS_PORT"       "WebSocket port        (default: 3001)"
	@printf "    %-18s %s\n" "API_URL"       "Market maker base URL (default: http://localhost:3000)"
	@printf "    %-18s %s\n" "MARKET"        "Market maker symbol   (default: TATA_INR)"
	@printf "    %-18s %s\n" "USER_ID"       "Market maker user ID  (default: 5)"
	@printf "    %-18s %s\n" "GIN_MODE"      "Gin log mode          (default: release)"
	@printf "    %-18s %s\n" "WITH_SNAPSHOT" "Engine snapshot path  (default: disabled)"
	@printf "\n  \033[90mStartup order\033[0m\n"
	@printf "    1. make seed       — initialise the database (once)\n"
	@printf "    2. make run-engine — start the matching engine\n"
	@printf "    3. make run-db     — start the DB worker\n"
	@printf "    4. make run-api    — start the HTTP API\n"
	@printf "    5. make run-ws     — start the WebSocket server\n"
	@printf "    6. make run-mm     — start the market maker\n"
	@printf "\n"
