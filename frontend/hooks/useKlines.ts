'use client'

import { useEffect, useState, useCallback } from 'react'
import { api } from '@/lib/api'
import type { Interval } from '@/lib/constants'
import type { Kline } from '@/types'

interface KlinesState {
  klines: Kline[]
  isLoading: boolean
  refetch: () => void
}

function getLookbackMs(interval: Interval): number {
  switch (interval) {
    case '1m':
      return 60 * 60 * 1000 * 6 // 6 hours of 1m candles = 360 candles
    case '1h':
      return 60 * 60 * 1000 * 24 * 30 // 30 days of 1h candles = 720 candles
    case '1w':
      return 60 * 60 * 1000 * 24 * 7 * 52 // 52 weeks
    default:
      return 60 * 60 * 1000 * 6
  }
}

export function useKlines(market: string, interval: Interval): KlinesState {
  const [klines, setKlines] = useState<Kline[]>([])
  const [isLoading, setIsLoading] = useState(true)

  const fetchKlines = useCallback(async () => {
    setIsLoading(true)
    try {
      // API expects Unix timestamps in seconds
      const endTime = Math.floor(Date.now() / 1000)
      const startTime = endTime - Math.floor(getLookbackMs(interval) / 1000)

      const raw = await api.getKlines(market, interval, startTime, endTime)

      const parsed: Kline[] = raw.map((r) => ({
        time: Math.floor(new Date(r.start).getTime() / 1000),
        open: Number(r.open),
        high: Number(r.high),
        low: Number(r.low),
        close: Number(r.close),
        volume: Number(r.volume),
      }))

      // Sort ascending by time
      parsed.sort((a, b) => a.time - b.time)
      setKlines(parsed)
    } catch (err) {
      console.warn('[useKlines] Failed to fetch klines', err)
      setKlines([])
    } finally {
      setIsLoading(false)
    }
  }, [market, interval])

  useEffect(() => {
    fetchKlines()
  }, [fetchKlines])

  return { klines, isLoading, refetch: fetchKlines }
}
