package ws

import (
	"context"
	"log/slog"
	"sync"

	"github.com/redis/go-redis/v9"
)

// SubscriptionManager maps WebSocket client IDs to Redis pub/sub channels.
//
// Design:
//   - One Redis PubSub connection is shared across all clients.
//   - A channel is subscribed on Redis only when the first client requests it,
//     and unsubscribed when the last client leaves.
//   - A single dispatch goroutine fans out incoming Redis messages to all
//     clients subscribed to that channel.
type SubscriptionManager struct {
	mu sync.RWMutex

	// subscriptions: userId → []channel
	subscriptions map[string][]string

	// reverseSubscriptions: channel → []userId
	reverseSubscriptions map[string][]string

	pubsub      *redis.PubSub
	userManager *UserManager // injected after construction to break the init cycle
}

// newSubscriptionManager creates the manager and starts the dispatch goroutine.
// The goroutine stops when ctx is cancelled.
func newSubscriptionManager(ctx context.Context, client *redis.Client) *SubscriptionManager {
	// Subscribe to no channels yet; channels are added dynamically.
	pubsub := client.Subscribe(ctx)

	sm := &SubscriptionManager{
		subscriptions:        make(map[string][]string),
		reverseSubscriptions: make(map[string][]string),
		pubsub:               pubsub,
	}

	go sm.dispatch(ctx, pubsub.Channel())
	return sm
}

// setUserManager breaks the construction cycle:
// UserManager needs SubscriptionManager and vice-versa.
func (sm *SubscriptionManager) setUserManager(um *UserManager) {
	sm.mu.Lock()
	sm.userManager = um
	sm.mu.Unlock()
}

// dispatch reads from the Redis pub/sub channel and fans messages out to clients.
func (sm *SubscriptionManager) dispatch(ctx context.Context, ch <-chan *redis.Message) {
	for {
		select {
		case <-ctx.Done():
			return
		case msg, ok := <-ch:
			if !ok {
				return
			}

			// Copy the subscriber list under RLock, then release before emitting.
			sm.mu.RLock()
			rawIds := sm.reverseSubscriptions[msg.Channel]
			ids := make([]string, len(rawIds))
			copy(ids, rawIds)
			um := sm.userManager
			sm.mu.RUnlock()

			if um == nil {
				continue
			}
			payload := []byte(msg.Payload)
			for _, uid := range ids {
				if user := um.GetUser(uid); user != nil {
					user.Emit(payload)
				}
			}
		}
	}
}

// Subscribe registers userId for the given channel.
// If this is the first subscriber, the channel is subscribed on Redis.
func (sm *SubscriptionManager) Subscribe(userId, channel string) {
	sm.mu.Lock()

	// Idempotent check.
	for _, ch := range sm.subscriptions[userId] {
		if ch == channel {
			sm.mu.Unlock()
			return
		}
	}

	sm.subscriptions[userId] = append(sm.subscriptions[userId], channel)
	sm.reverseSubscriptions[channel] = append(sm.reverseSubscriptions[channel], userId)
	isFirst := len(sm.reverseSubscriptions[channel]) == 1

	sm.mu.Unlock()

	if isFirst {
		if err := sm.pubsub.Subscribe(context.Background(), channel); err != nil {
			slog.Error("Failed to subscribe to Redis channel", "channel", channel, "error", err)
		}
	}
}

// Unsubscribe removes userId from the given channel.
// If no subscribers remain, the channel is unsubscribed from Redis.
func (sm *SubscriptionManager) Unsubscribe(userId, channel string) {
	sm.mu.Lock()

	sm.subscriptions[userId] = removeStr(sm.subscriptions[userId], channel)
	sm.reverseSubscriptions[channel] = removeStr(sm.reverseSubscriptions[channel], userId)
	isEmpty := len(sm.reverseSubscriptions[channel]) == 0
	if isEmpty {
		delete(sm.reverseSubscriptions, channel)
	}

	sm.mu.Unlock()

	if isEmpty {
		if err := sm.pubsub.Unsubscribe(context.Background(), channel); err != nil {
			slog.Error("Failed to unsubscribe from Redis channel", "channel", channel, "error", err)
		}
	}
}

// UserLeft removes all subscriptions for userId (called on WebSocket disconnect).
func (sm *SubscriptionManager) UserLeft(userId string) {
	sm.mu.Lock()
	channels := sm.subscriptions[userId]
	delete(sm.subscriptions, userId)

	var toUnsubscribe []string
	for _, ch := range channels {
		sm.reverseSubscriptions[ch] = removeStr(sm.reverseSubscriptions[ch], userId)
		if len(sm.reverseSubscriptions[ch]) == 0 {
			delete(sm.reverseSubscriptions, ch)
			toUnsubscribe = append(toUnsubscribe, ch)
		}
	}
	sm.mu.Unlock()

	for _, ch := range toUnsubscribe {
		if err := sm.pubsub.Unsubscribe(context.Background(), ch); err != nil {
			slog.Error("Failed to unsubscribe from Redis channel on user leave",
				"channel", ch, "userId", userId, "error", err)
		}
	}

	slog.Info("User left WebSocket", "userId", userId, "channelsRemoved", len(channels))
}

// Close shuts down the underlying Redis pub/sub connection.
func (sm *SubscriptionManager) Close() error {
	return sm.pubsub.Close()
}

func removeStr(slice []string, s string) []string {
	out := slice[:0]
	for _, v := range slice {
		if v != s {
			out = append(out, v)
		}
	}
	return out
}
