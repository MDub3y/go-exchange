package ws

import (
	"context"
	"log/slog"
	"net/http"

	"github.com/gorilla/websocket"
	"github.com/redis/go-redis/v9"
)

var upgrader = websocket.Upgrader{
	ReadBufferSize:  4096,
	WriteBufferSize: 4096,
	// Allow all origins; tighten in production via CheckOrigin.
	CheckOrigin: func(r *http.Request) bool { return true },
}

// Server is an http.Handler that upgrades HTTP connections to WebSocket.
type Server struct {
	um *UserManager
	sm *SubscriptionManager
}

// NewServer wires up UserManager and SubscriptionManager, breaking the
// circular dependency by injecting each into the other after construction.
func NewServer(ctx context.Context, redisClient *redis.Client) *Server {
	sm := newSubscriptionManager(ctx, redisClient)
	um := newUserManager(sm)
	sm.setUserManager(um)
	return &Server{um: um, sm: sm}
}

// ServeHTTP upgrades the connection and handles it in a new goroutine.
func (s *Server) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		slog.Error("WebSocket upgrade failed", "error", err)
		return
	}
	// AddUser blocks until the client disconnects — run in its own goroutine.
	go s.um.AddUser(conn)
}

// Close shuts down the Redis pub/sub connection.
func (s *Server) Close() error {
	return s.sm.Close()
}
