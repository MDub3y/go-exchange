package ws

import (
	"log/slog"
	"math/rand"
	"sync"

	"github.com/gorilla/websocket"
)

// UserManager tracks all connected WebSocket clients.
type UserManager struct {
	mu    sync.RWMutex
	users map[string]*User
	sm    *SubscriptionManager
}

func newUserManager(sm *SubscriptionManager) *UserManager {
	return &UserManager{
		users: make(map[string]*User),
		sm:    sm,
	}
}

// AddUser upgrades the WebSocket connection, registers the user, and blocks
// until the connection closes. Must be called in its own goroutine.
func (um *UserManager) AddUser(ws *websocket.Conn) {
	id := randomWSId()
	user := newUser(id, ws, um.sm)

	um.mu.Lock()
	um.users[id] = user
	um.mu.Unlock()

	slog.Info("WebSocket client connected", "userId", id)

	// writePump runs concurrently; readPump blocks until the connection closes.
	go user.writePump()
	user.readPump(func() {
		um.mu.Lock()
		delete(um.users, id)
		um.mu.Unlock()

		um.sm.UserLeft(id)
		slog.Info("WebSocket client disconnected", "userId", id)
	})
}

// GetUser returns the User for the given ID, or nil if not found.
func (um *UserManager) GetUser(id string) *User {
	um.mu.RLock()
	defer um.mu.RUnlock()
	return um.users[id]
}

// Len returns the number of connected clients.
func (um *UserManager) Len() int {
	um.mu.RLock()
	defer um.mu.RUnlock()
	return len(um.users)
}

func randomWSId() string {
	const chars = "abcdefghijklmnopqrstuvwxyz0123456789"
	b := make([]byte, 26)
	for i := range b {
		b[i] = chars[rand.Intn(len(chars))]
	}
	return string(b)
}
