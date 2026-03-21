'use client'

import { useEffect, useRef, useState } from 'react'
import { useKlines } from '@/hooks/useKlines'
import type { Interval } from '@/lib/constants'
import type { Kline } from '@/types'

interface TradingChartProps {
  market: string
}

const TIMEFRAMES: { label: string; interval: Interval }[] = [
  { label: '1m', interval: '1m' },
  { label: '1h', interval: '1h' },
  { label: '1w', interval: '1w' },
]

const CHART_TABS = ['Chart', 'Depth', 'Margin']

function ChartInner({ market }: TradingChartProps) {
  const [activeTab, setActiveTab] = useState('Chart')
  const [activeInterval, setActiveInterval] = useState<Interval>('1m')
  const chartContainerRef = useRef<HTMLDivElement>(null)
  const chartRef = useRef<ReturnType<typeof import('lightweight-charts')['createChart']> | null>(null)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const seriesRef = useRef<{ setData: (d: any) => void } | null>(null)
  // Keep klines in a ref so the chart init callback can read the latest value
  const klinesRef = useRef<Kline[]>([])

  const { klines, isLoading } = useKlines(market, activeInterval)

  // Keep klinesRef in sync with state
  useEffect(() => {
    klinesRef.current = klines
    // If series already initialized, push data immediately
    if (seriesRef.current && klines.length > 0) {
      seriesRef.current.setData(klines)
    }
  }, [klines])

  // Initialize chart
  useEffect(() => {
    if (activeTab !== 'Chart') return
    if (!chartContainerRef.current) return
    if (typeof window === 'undefined') return

    let chart: ReturnType<typeof import('lightweight-charts')['createChart']> | null = null

    import('lightweight-charts').then(({ createChart, ColorType }) => {
      if (!chartContainerRef.current) return

      chart = createChart(chartContainerRef.current, {
        autoSize: true,
        layout: {
          background: { type: ColorType.Solid, color: '#0a0a0a' },
          textColor: '#9ca3af',
        },
        grid: {
          vertLines: { color: '#1f2937' },
          horzLines: { color: '#1f2937' },
        },
        crosshair: {
          vertLine: { color: '#4b5563' },
          horzLine: { color: '#4b5563' },
        },
        rightPriceScale: {
          borderColor: '#374151',
        },
        timeScale: {
          borderColor: '#374151',
          timeVisible: true,
          secondsVisible: false,
        },
      })

      const candleSeries = chart.addCandlestickSeries({
        upColor: '#10b981',
        downColor: '#ef4444',
        borderUpColor: '#10b981',
        borderDownColor: '#ef4444',
        wickUpColor: '#10b981',
        wickDownColor: '#ef4444',
      })

      chartRef.current = chart
      seriesRef.current = candleSeries

      // Apply any klines that loaded before the chart was ready
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      if (klinesRef.current.length > 0) {
        candleSeries.setData(klinesRef.current as any)
      }
    })

    return () => {
      chart?.remove()
      chartRef.current = null
      seriesRef.current = null
    }
  }, [activeTab])

  return (
    <div className="flex flex-col h-full bg-[#0a0a0a]">
      {/* Chart tabs */}
      <div className="flex items-center justify-between px-3 border-b border-gray-800">
        <div className="flex">
          {CHART_TABS.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-3 py-2.5 text-sm font-medium border-b-2 transition-colors ${
                activeTab === tab
                  ? 'text-white border-white'
                  : 'text-gray-400 border-transparent hover:text-gray-200'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
        {/* Timeframe buttons */}
        {activeTab === 'Chart' && (
          <div className="flex items-center gap-1">
            {TIMEFRAMES.map((tf) => (
              <button
                key={tf.label}
                onClick={() => setActiveInterval(tf.interval)}
                className={`px-2 py-1 text-xs rounded transition-colors ${
                  activeInterval === tf.interval
                    ? 'bg-[#374151] text-white'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                {tf.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Chart content */}
      <div className="flex-1 relative min-h-0">
        {activeTab === 'Chart' ? (
          <>
            {isLoading && (
              <div className="absolute inset-0 flex items-center justify-center bg-[#0a0a0a]/80 z-10">
                <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
              </div>
            )}
            <div ref={chartContainerRef} className="w-full h-full" />
          </>
        ) : (
          <div className="flex items-center justify-center h-full text-gray-500 text-sm">
            {activeTab} — Coming soon
          </div>
        )}
      </div>
    </div>
  )
}

export default function TradingChart({ market }: TradingChartProps) {
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  if (!mounted) {
    return (
      <div className="flex-1 flex items-center justify-center bg-[#0a0a0a] border-b border-gray-800">
        <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  return <ChartInner market={market} />
}
