import { WS_URL } from './constants'

class WSManager {
  private ws: WebSocket | null = null
  private url: string
  private channels = new Map<string, Set<(data: unknown) => void>>()
  private reconnectDelay = 1000
  private dead = false
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null

  constructor(url: string) {
    this.url = url
    this.connect()
  }

  subscribe(channel: string, handler: (data: unknown) => void): () => void {
    if (!this.channels.has(channel)) {
      this.channels.set(channel, new Set())
      // Send SUBSCRIBE if socket is open
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(
          JSON.stringify({ method: 'SUBSCRIBE', params: [channel] })
        )
      }
    }
    this.channels.get(channel)!.add(handler)

    return () => {
      const set = this.channels.get(channel)
      if (!set) return
      set.delete(handler)
      if (set.size === 0) {
        this.channels.delete(channel)
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
          this.ws.send(
            JSON.stringify({ method: 'UNSUBSCRIBE', params: [channel] })
          )
        }
      }
    }
  }

  private connect() {
    if (this.dead) return

    try {
      const ws = new WebSocket(this.url)
      this.ws = ws

      ws.onopen = () => {
        console.log('[WSManager] Connected to', this.url)
        this.reconnectDelay = 1000
        // Re-subscribe all active channels
        const channels = Array.from(this.channels.keys())
        if (channels.length > 0) {
          ws.send(
            JSON.stringify({ method: 'SUBSCRIBE', params: channels })
          )
        }
      }

      ws.onmessage = (event: MessageEvent) => {
        this.dispatch(event.data as string)
      }

      ws.onerror = (err) => {
        console.warn('[WSManager] WebSocket error', err)
      }

      ws.onclose = () => {
        if (!this.dead) {
          console.log('[WSManager] Disconnected, scheduling reconnect in', this.reconnectDelay, 'ms')
          this.scheduleReconnect()
        }
      }
    } catch (err) {
      console.warn('[WSManager] Failed to create WebSocket', err)
      this.scheduleReconnect()
    }
  }

  private dispatch(raw: string) {
    let parsed: unknown
    try {
      parsed = JSON.parse(raw)
    } catch {
      return
    }

    // Handle both {stream, data} envelope and direct data shapes
    const msg = parsed as Record<string, unknown>

    if (msg.stream && typeof msg.stream === 'string') {
      const handlers = this.channels.get(msg.stream as string)
      if (handlers) {
        handlers.forEach((h) => h(msg.data))
      }
      return
    }

    // Fallback: try to match by event type embedded in data
    if (msg.e && typeof msg.e === 'string') {
      // Broadcast to all channels that match the event type pattern
      this.channels.forEach((handlers, channel) => {
        const [event] = channel.split('@')
        if (event === msg.e) {
          handlers.forEach((h) => h(msg))
        }
      })
    }
  }

  private scheduleReconnect() {
    if (this.dead) return
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer)
    this.reconnectTimer = setTimeout(() => {
      this.reconnectDelay = Math.min(this.reconnectDelay * 2, 30_000)
      this.connect()
    }, this.reconnectDelay)
  }

  destroy() {
    this.dead = true
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer)
    this.ws?.close()
    this.ws = null
  }
}

// Singleton - created only in browser
export let wsManager: WSManager | null = null
if (typeof window !== 'undefined') {
  wsManager = new WSManager(WS_URL)
}
