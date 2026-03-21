'use client'

import { useEffect, useRef, useState } from 'react'
import { wsManager } from '@/lib/websocket'
import { TRADE_HISTORY_SIZE } from '@/lib/constants'
import type { Trade, WSTradeData } from '@/types'

interface TradesState {
  trades: Trade[]
  isLoading: boolean
}

let tradeIdCounter = 0

export function useTrades(market: string): TradesState {
  const bufferRef = useRef<Trade[]>([])
  const [state, setState] = useState<TradesState>({
    trades: [],
    isLoading: true,
  })

  useEffect(() => {
    bufferRef.current = []
    setState({ trades: [], isLoading: true })

    const channel = `trade@${market}`
    const unsubscribe = wsManager?.subscribe(channel, (rawData: unknown) => {
      const data = rawData as WSTradeData

      const trade: Trade = {
        id: data.t ?? ++tradeIdCounter,
        price: data.p,
        qty: data.q,
        isBuyerMaker: data.m,
        timestamp: data.t ?? Date.now(),
      }

      bufferRef.current = [trade, ...bufferRef.current].slice(0, TRADE_HISTORY_SIZE)
      setState({ trades: [...bufferRef.current], isLoading: false })
    })

    // Mark as not loading after subscription is set up
    const timer = setTimeout(() => {
      setState((s) => ({ ...s, isLoading: false }))
    }, 2000)

    return () => {
      unsubscribe?.()
      clearTimeout(timer)
    }
  }, [market])

  return state
}
