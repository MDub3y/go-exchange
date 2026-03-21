'use client'

import { useOrderBook } from '@/hooks/useOrderBook'
import { formatPrice } from '@/lib/utils'
import { cn } from '@/lib/utils'
import type { OrderLevel } from '@/types'

interface OrderBookProps {
  market: string
}

interface OrderRowProps {
  level: OrderLevel
  maxTotal: number
  side: 'bid' | 'ask'
}

function OrderRow({ level, maxTotal, side }: OrderRowProps) {
  const pct = maxTotal > 0 ? (level.cumTotal / maxTotal) * 100 : 0
  const isBid = side === 'bid'

  const bg = isBid
    ? `linear-gradient(to left, rgba(0,192,116,0.15) ${pct}%, transparent ${pct}%)`
    : `linear-gradient(to left, rgba(240,57,96,0.15) ${pct}%, transparent ${pct}%)`

  return (
    <div
      className="relative flex items-center px-2 py-[2px] text-xs font-mono hover:bg-white/5"
      style={{ background: bg, height: '18px' }}
    >
      <span
        className={cn(
          'flex-1 text-left',
          isBid ? 'text-buy' : 'text-sell'
        )}
      >
        {formatPrice(parseFloat(level.price))}
      </span>
      <span className="flex-1 text-right text-text-primary">
        {parseFloat(level.qty).toFixed(4)}
      </span>
      <span className="flex-1 text-right text-text-secondary">
        {level.cumTotal.toFixed(4)}
      </span>
    </div>
  )
}

export function OrderBook({ market }: OrderBookProps) {
  const { bids, asks, midPrice, spread, spreadPct, isLoading } = useOrderBook(market)

  const maxBidTotal = bids.length > 0 ? bids[bids.length - 1].cumTotal : 1
  const maxAskTotal = asks.length > 0 ? asks[asks.length - 1].cumTotal : 1
  const maxTotal = Math.max(maxBidTotal, maxAskTotal)

  // For display: asks are shown top-to-bottom with worst ask first (farthest from mid)
  // So we reverse asks: best ask (lowest price) should be closest to mid
  const displayAsks = [...asks].reverse()

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Header */}
      <div className="border-b border-exchange-border px-2 py-2">
        <h3 className="text-xs font-semibold text-text-secondary tracking-wider uppercase">
          Order Book
        </h3>
      </div>

      {/* Column Headers */}
      <div className="flex items-center border-b border-exchange-border px-2 py-1">
        <span className="flex-1 text-left text-[10px] font-medium text-text-muted uppercase tracking-wider">
          Price
        </span>
        <span className="flex-1 text-right text-[10px] font-medium text-text-muted uppercase tracking-wider">
          Size
        </span>
        <span className="flex-1 text-right text-[10px] font-medium text-text-muted uppercase tracking-wider">
          Total
        </span>
      </div>

      {isLoading ? (
        <div className="flex flex-1 items-center justify-center">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-exchange-border border-t-accent" />
        </div>
      ) : (
        <div className="flex flex-1 flex-col overflow-hidden">
          {/* Asks (red) - displayed worst to best (top to bottom) */}
          <div className="flex-1 overflow-hidden">
            <div className="flex flex-col justify-end" style={{ minHeight: '100%' }}>
              {displayAsks.map((level, i) => (
                <OrderRow
                  key={`ask-${level.price}-${i}`}
                  level={level}
                  maxTotal={maxTotal}
                  side="ask"
                />
              ))}
            </div>
          </div>

          {/* Mid Price / Spread */}
          <div className="flex items-center justify-between border-y border-exchange-border bg-exchange-card px-2 py-1">
            <span className="text-sm font-bold font-mono text-text-primary">
              {formatPrice(midPrice)}
            </span>
            <span className="text-[10px] text-text-secondary font-mono">
              Spread: {formatPrice(spread)} ({spreadPct.toFixed(3)}%)
            </span>
          </div>

          {/* Bids (green) - displayed best to worst (top to bottom) */}
          <div className="flex-1 overflow-hidden">
            {bids.map((level, i) => (
              <OrderRow
                key={`bid-${level.price}-${i}`}
                level={level}
                maxTotal={maxTotal}
                side="bid"
              />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
