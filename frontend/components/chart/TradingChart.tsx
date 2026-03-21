'use client'

import { useEffect, useRef, useState } from 'react'
import {
  createChart,
  ColorType,
  type IChartApi,
  type ISeriesApi,
  type CandlestickData,
  type HistogramData,
  type Time,
} from 'lightweight-charts'
import { useKlines } from '@/hooks/useKlines'
import { INTERVALS, type Interval } from '@/lib/constants'
import { formatPrice } from '@/lib/utils'
import { cn } from '@/lib/utils'

interface TradingChartProps {
  market: string
}

export function TradingChart({ market }: TradingChartProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const chartRef = useRef<IChartApi | null>(null)
  const candleSeriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null)
  const volumeSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null)

  const [interval, setSelectedInterval] = useState<Interval>('1m')
  const { klines, isLoading } = useKlines(market, interval)

  // Create chart on mount
  useEffect(() => {
    if (!containerRef.current) return

    const chart = createChart(containerRef.current, {
      layout: {
        background: { type: ColorType.Solid, color: '#0a0b0f' },
        textColor: '#64748b',
        fontFamily: "'SF Mono', 'Fira Code', monospace",
        fontSize: 11,
      },
      grid: {
        vertLines: { color: '#1a1d26', style: 1 },
        horzLines: { color: '#1a1d26', style: 1 },
      },
      crosshair: {
        mode: 1,
        vertLine: {
          color: '#374151',
          labelBackgroundColor: '#1a1d26',
        },
        horzLine: {
          color: '#374151',
          labelBackgroundColor: '#1a1d26',
        },
      },
      rightPriceScale: {
        borderColor: '#1a1d26',
        textColor: '#64748b',
      },
      timeScale: {
        borderColor: '#1a1d26',
        timeVisible: true,
        secondsVisible: interval === '1m',
      },
      handleScroll: { mouseWheel: true, pressedMouseMove: true },
      handleScale: { mouseWheel: true, pinch: true },
      width: containerRef.current.clientWidth,
      height: containerRef.current.clientHeight,
    })

    chartRef.current = chart

    // Candlestick series
    const candleSeries = chart.addCandlestickSeries({
      upColor: '#00c074',
      downColor: '#f03960',
      borderUpColor: '#00c074',
      borderDownColor: '#f03960',
      wickUpColor: '#00c074',
      wickDownColor: '#f03960',
      priceLineVisible: true,
      priceLineColor: '#7c3aed',
      priceLineWidth: 1,
    })
    candleSeriesRef.current = candleSeries

    // Volume series (histogram)
    const volumeSeries = chart.addHistogramSeries({
      color: '#00c074',
      priceFormat: { type: 'volume' },
      priceScaleId: 'vol',
    })
    chart.priceScale('vol').applyOptions({
      scaleMargins: { top: 0.8, bottom: 0 },
    })
    volumeSeriesRef.current = volumeSeries

    // ResizeObserver
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect
        chart.applyOptions({ width, height })
        chart.timeScale().fitContent()
      }
    })
    resizeObserver.observe(containerRef.current)

    return () => {
      resizeObserver.disconnect()
      chart.remove()
      chartRef.current = null
      candleSeriesRef.current = null
      volumeSeriesRef.current = null
    }
  }, [interval])

  // Update chart data when klines change
  useEffect(() => {
    if (!candleSeriesRef.current || !volumeSeriesRef.current || klines.length === 0) return

    const candleData: CandlestickData<Time>[] = klines.map((k) => ({
      time: k.time as Time,
      open: k.open,
      high: k.high,
      low: k.low,
      close: k.close,
    }))

    const volumeData: HistogramData<Time>[] = klines.map((k) => ({
      time: k.time as Time,
      value: k.volume,
      color: k.close >= k.open ? 'rgba(0,192,116,0.5)' : 'rgba(240,57,96,0.5)',
    }))

    candleSeriesRef.current.setData(candleData)
    volumeSeriesRef.current.setData(volumeData)
    chartRef.current?.timeScale().fitContent()
  }, [klines])

  const lastKline = klines[klines.length - 1]
  const firstKline = klines[0]
  const priceChange = lastKline && firstKline ? lastKline.close - firstKline.open : 0
  const priceChangePct = firstKline ? (priceChange / firstKline.open) * 100 : 0
  const isPositive = priceChange >= 0

  return (
    <div className="flex h-full flex-col">
      {/* Chart Header */}
      <div className="flex items-center justify-between border-b border-exchange-border px-4 py-2">
        <div className="flex items-center gap-4">
          <span className="text-sm font-semibold text-text-primary">{market.replace('_', '/')}</span>
          {lastKline && (
            <>
              <span
                className={cn(
                  'text-lg font-bold font-mono',
                  isPositive ? 'text-buy' : 'text-sell'
                )}
              >
                {formatPrice(lastKline.close)}
              </span>
              <span
                className={cn(
                  'text-xs font-mono',
                  isPositive ? 'text-buy' : 'text-sell'
                )}
              >
                {isPositive ? '+' : ''}{priceChangePct.toFixed(2)}%
              </span>
            </>
          )}
        </div>

        {/* Interval Selector */}
        <div className="flex items-center gap-1">
          {INTERVALS.map((iv) => (
            <button
              key={iv}
              onClick={() => setSelectedInterval(iv)}
              className={cn(
                'rounded px-2 py-0.5 text-xs font-mono transition-colors',
                interval === iv
                  ? 'bg-accent text-white'
                  : 'text-text-secondary hover:bg-exchange-card hover:text-text-primary'
              )}
            >
              {iv}
            </button>
          ))}
        </div>
      </div>

      {/* Chart Container */}
      <div className="relative flex-1">
        {isLoading && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-exchange-bg/80">
            <div className="flex flex-col items-center gap-2">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-exchange-border border-t-accent" />
              <span className="text-xs text-text-secondary">Loading chart...</span>
            </div>
          </div>
        )}
        <div ref={containerRef} className="h-full w-full" />
      </div>
    </div>
  )
}
