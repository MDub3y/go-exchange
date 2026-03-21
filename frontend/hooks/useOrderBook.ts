'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
import { wsManager } from '@/lib/websocket'
import { api } from '@/lib/api'
import { ORDERBOOK_LEVELS } from '@/lib/constants'
import type { OrderLevel, WSDepthData } from '@/types'

interface OrderBookState {
  bids: OrderLevel[]
  asks: OrderLevel[]
  midPrice: number
  spread: number
  spreadPct: number
  isLoading: boolean
}

function buildLevels(
  map: Map<string, string>,
  side: 'bid' | 'ask',
  levels: number
): OrderLevel[] {
  const entries = Array.from(map.entries())
    .filter(([, qty]) => parseFloat(qty) > 0)
    .map(([price, qty]) => ({ price, qty: parseFloat(qty) }))

  if (side === 'bid') {
    entries.sort((a, b) => parseFloat(b.price) - parseFloat(a.price))
  } else {
    entries.sort((a, b) => parseFloat(a.price) - parseFloat(b.price))
  }

  const top = entries.slice(0, levels)
  let cumTotal = 0
  return top.map((e) => {
    cumTotal += e.qty
    return {
      price: e.price,
      qty: String(e.qty),
      cumTotal,
    }
  })
}

export function useOrderBook(market: string): OrderBookState {
  const bidsMap = useRef<Map<string, string>>(new Map())
  const asksMap = useRef<Map<string, string>>(new Map())

  const [state, setState] = useState<OrderBookState>({
    bids: [],
    asks: [],
    midPrice: 0,
    spread: 0,
    spreadPct: 0,
    isLoading: true,
  })

  const recompute = useCallback(() => {
    const bids = buildLevels(bidsMap.current, 'bid', ORDERBOOK_LEVELS)
    const asks = buildLevels(asksMap.current, 'ask', ORDERBOOK_LEVELS)

    const bestBid = bids.length > 0 ? parseFloat(bids[0].price) : 0
    const bestAsk = asks.length > 0 ? parseFloat(asks[0].price) : 0

    const midPrice = bestBid > 0 && bestAsk > 0 ? (bestBid + bestAsk) / 2 : bestBid || bestAsk
    const spread = bestAsk > 0 && bestBid > 0 ? bestAsk - bestBid : 0
    const spreadPct = midPrice > 0 ? (spread / midPrice) * 100 : 0

    setState({
      bids,
      asks,
      midPrice,
      spread,
      spreadPct,
      isLoading: false,
    })
  }, [])

  useEffect(() => {
    bidsMap.current = new Map()
    asksMap.current = new Map()
    setState((s) => ({ ...s, isLoading: true }))

    // Fetch REST snapshot
    api
      .getDepth(market)
      .then((snapshot) => {
        const bm = new Map<string, string>()
        const am = new Map<string, string>()
        snapshot.bids.forEach(([p, q]) => bm.set(p, q))
        snapshot.asks.forEach(([p, q]) => am.set(p, q))
        bidsMap.current = bm
        asksMap.current = am
        recompute()
      })
      .catch((err) => {
        console.warn('[useOrderBook] Failed to fetch depth snapshot', err)
        setState((s) => ({ ...s, isLoading: false }))
      })

    // Subscribe to WS deltas
    const channel = `depth@${market}`
    const unsubscribe = wsManager?.subscribe(channel, (rawData: unknown) => {
      const data = rawData as WSDepthData
      if (data.b) {
        data.b.forEach(([price, qty]) => {
          if (qty === '0' || parseFloat(qty) === 0) {
            bidsMap.current.delete(price)
          } else {
            bidsMap.current.set(price, qty)
          }
        })
      }
      if (data.a) {
        data.a.forEach(([price, qty]) => {
          if (qty === '0' || parseFloat(qty) === 0) {
            asksMap.current.delete(price)
          } else {
            asksMap.current.set(price, qty)
          }
        })
      }
      recompute()
    })

    return () => {
      unsubscribe?.()
    }
  }, [market, recompute])

  return state
}
