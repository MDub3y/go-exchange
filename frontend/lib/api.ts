import { API_URL } from './constants'
import type { Order, CreateOrderPayload, Kline } from '@/types'

interface KlineResponse {
  start: string   // ISO timestamp from API e.g. "2026-03-21T17:54:00+05:30"
  end: string
  open: string | number
  high: string | number
  low: string | number
  close: string | number
  volume: string | number
  quoteVolume: string | number
  trades: number
}

async function fetchJSON<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  })
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText)
    throw new Error(`API error ${res.status}: ${text}`)
  }
  return res.json() as Promise<T>
}

export const api = {
  async getDepth(symbol: string): Promise<{ bids: [string, string][]; asks: [string, string][] }> {
    return fetchJSON(`${API_URL}/api/v1/depth?symbol=${encodeURIComponent(symbol)}`)
  },

  async getKlines(
    market: string,
    interval: string,
    startTime: number,
    endTime: number
  ): Promise<KlineResponse[]> {
    const params = new URLSearchParams({
      market,
      interval,
      startTime: String(startTime),
      endTime: String(endTime),
    })
    return fetchJSON(`${API_URL}/api/v1/klines?${params.toString()}`)
  },

  async getOpenOrders(userId: string, market: string): Promise<Order[]> {
    const params = new URLSearchParams({ userId, market })
    return fetchJSON(`${API_URL}/api/v1/order/open?${params.toString()}`)
  },

  async createOrder(payload: CreateOrderPayload): Promise<unknown> {
    return fetchJSON(`${API_URL}/api/v1/order`, {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  async cancelOrder(orderId: string, market: string): Promise<unknown> {
    return fetchJSON(`${API_URL}/api/v1/order`, {
      method: 'DELETE',
      body: JSON.stringify({ orderId, market }),
    })
  },
}

export type { KlineResponse, Kline }
