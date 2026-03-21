package ws

import (
	"context"
	"encoding/json"
	"log/slog"
	"sync"
	"time"

	"github.com/gorilla/websocket"
)

const (
	writeWait  = 10 * time.Second
	pongWait   = 60 * time.Second
	pingPeriod = (pongWait * 9) / 10 // 54 s — must be < pongWait
	maxMsgSize = 512 * 1024           // 512 KB
	sendBuf    = 256                  // outbound message buffer per client
)

// User represents a single connected WebSocket client.
type User struct {
	id   string
	ws   *websocket.Conn
	send chan []byte
	sm   *SubscriptionManager

	// ctx/cancel + once guard the single-close of the connection.
	ctx    context.Context
	cancel context.CancelFunc
	once   sync.Once
}

func newUser(id string, ws *websocket.Conn, sm *SubscriptionManager) *User {
	ctx, cancel := context.WithCancel(context.Background())
	return &User{
		id:     id,
		ws:     ws,
		send:   make(chan []byte, sendBuf),
		sm:     sm,
		ctx:    ctx,
		cancel: cancel,
	}
}

// ID returns the user's unique identifier.
func (u *User) ID() string { return u.id }

// Emit enqueues data for delivery to the WebSocket client.
// If the connection is already closed, or the buffer is full, the client is dropped.
func (u *User) Emit(data []byte) {
	// Fast-path: already gone.
	select {
	case <-u.ctx.Done():
		return
	default:
	}

	select {
	case u.send <- data:
	case <-u.ctx.Done():
		// closed between the two selects — safe to ignore
	default:
		slog.Warn("WebSocket send buffer full, dropping client", "userId", u.id)
		u.shutdown()
	}
}

// shutdown closes the WebSocket exactly once and cancels the context.
func (u *User) shutdown() {
	u.once.Do(func() {
		u.cancel()
		u.ws.Close()
	})
}

// writePump serialises all outbound writes and handles periodic pings.
// Must run in its own goroutine.
func (u *User) writePump() {
	ticker := time.NewTicker(pingPeriod)
	defer func() {
		ticker.Stop()
		u.shutdown()
	}()

	for {
		select {
		case msg := <-u.send:
			u.ws.SetWriteDeadline(time.Now().Add(writeWait))
			if err := u.ws.WriteMessage(websocket.TextMessage, msg); err != nil {
				return
			}

		case <-ticker.C:
			u.ws.SetWriteDeadline(time.Now().Add(writeWait))
			if err := u.ws.WriteMessage(websocket.PingMessage, nil); err != nil {
				return
			}

		case <-u.ctx.Done():
			// Send a clean close frame, best-effort.
			u.ws.SetWriteDeadline(time.Now().Add(writeWait))
			u.ws.WriteMessage(websocket.CloseMessage,
				websocket.FormatCloseMessage(websocket.CloseNormalClosure, ""))
			return
		}
	}
}

// readPump reads client messages and dispatches them.
// Blocks until the connection closes; calls onClose when done.
func (u *User) readPump(onClose func()) {
	defer func() {
		u.shutdown()
		onClose()
	}()

	u.ws.SetReadLimit(maxMsgSize)
	u.ws.SetReadDeadline(time.Now().Add(pongWait))
	u.ws.SetPongHandler(func(string) error {
		return u.ws.SetReadDeadline(time.Now().Add(pongWait))
	})

	for {
		_, data, err := u.ws.ReadMessage()
		if err != nil {
			if websocket.IsUnexpectedCloseError(err,
				websocket.CloseGoingAway,
				websocket.CloseAbnormalClosure,
			) {
				slog.Debug("Unexpected WebSocket close", "userId", u.id, "error", err)
			}
			return
		}
		u.handleMessage(data)
	}
}

func (u *User) handleMessage(data []byte) {
	var msg IncomingMessage
	if err := json.Unmarshal(data, &msg); err != nil {
		slog.Warn("Invalid WebSocket message", "userId", u.id, "error", err)
		return
	}

	switch msg.Method {
	case MethodSubscribe:
		for _, ch := range msg.Params {
			u.sm.Subscribe(u.id, ch)
		}
	case MethodUnsubscribe:
		for _, ch := range msg.Params {
			u.sm.Unsubscribe(u.id, ch)
		}
	default:
		slog.Warn("Unknown WebSocket method", "userId", u.id, "method", msg.Method)
	}
}
