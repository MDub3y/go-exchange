'use client'

import { useOrderBook } from '@/hooks/useOrderBook'
import type { OrderLevel } from '@/types'

interface OrderBookProps {
  market: string
}

function BookRow({
  level,
  side,
  maxTotal,
}: {
  level: OrderLevel
  side: 'ask' | 'bid'
  maxTotal: number
}) {
  const pct = maxTotal > 0 ? Math.min((level.cumTotal / maxTotal) * 100, 100) : 0
  const isAsk = side === 'ask'

  const bg = isAsk
    ? `linear-gradient(to left, rgba(239,68,68,0.15) ${pct}%, transparent ${pct}%)`
    : `linear-gradient(to right, rgba(16,185,129,0.15) ${pct}%, transparent ${pct}%)`

  return (
    <div
      className="flex items-center justify-between px-3 h-[18px] text-xs font-mono cursor-pointer hover:bg-white/5"
      style={{ background: bg }}
    >
      <span className={isAsk ? 'text-red-400' : 'text-green-400'}>
        {parseFloat(level.price).toFixed(2)}
      </span>
      <span className="text-gray-300">{parseFloat(level.qty).toFixed(4)}</span>
      <span className="text-gray-500">{level.cumTotal.toFixed(4)}</span>
    </div>
  )
}

export default function OrderBook({ market }: OrderBookProps) {
  const { bids, asks, midPrice, spread, spreadPct, isLoading } = useOrderBook(market)

  const MAX_ROWS = 12
  const displayAsks = [...asks].slice(0, MAX_ROWS).reverse()
  const displayBids = bids.slice(0, MAX_ROWS)

  const maxAskTotal = asks.length > 0 ? asks[asks.length - 1]?.cumTotal ?? 0 : 0
  const maxBidTotal = bids.length > 0 ? bids[bids.length - 1]?.cumTotal ?? 0 : 0

  return (
    <div className="flex flex-col h-full bg-[#0a0a0a] overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2.5 border-b border-gray-800 flex-shrink-0">
        <span className="text-white font-semibold text-sm">Order Book</span>
        {/* Display mode icons (cosmetic) */}
        <div className="flex gap-1">
          {['both', 'asks', 'bids'].map((mode, i) => (
            <button
              key={mode}
              className={`w-6 h-5 rounded flex flex-col justify-center items-center gap-0.5 ${i === 0 ? 'bg-[#374151]' : 'hover:bg-[#374151]/50'}`}
            >
              {mode === 'both' && (
                <>
                  <div className="w-4 h-0.5 bg-red-400 opacity-70 rounded" />
                  <div className="w-4 h-0.5 bg-gray-600 rounded" />
                  <div className="w-4 h-0.5 bg-green-400 opacity-70 rounded" />
                </>
              )}
              {mode === 'asks' && (
                <>
                  <div className="w-4 h-0.5 bg-red-400 opacity-70 rounded" />
                  <div className="w-4 h-0.5 bg-red-400 opacity-70 rounded" />
                  <div className="w-4 h-0.5 bg-red-400 opacity-70 rounded" />
                </>
              )}
              {mode === 'bids' && (
                <>
                  <div className="w-4 h-0.5 bg-green-400 opacity-70 rounded" />
                  <div className="w-4 h-0.5 bg-green-400 opacity-70 rounded" />
                  <div className="w-4 h-0.5 bg-green-400 opacity-70 rounded" />
                </>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Column headers */}
      <div className="flex items-center justify-between px-3 py-1 text-xs text-gray-500 flex-shrink-0">
        <span>Price</span>
        <span>Size</span>
        <span>Total</span>
      </div>

      {isLoading ? (
        <div className="flex-1 flex items-center justify-center">
          <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <div className="flex flex-col overflow-hidden" style={{ height: 'calc(100% - 64px)' }}>
          {/* Asks section — fills top half, lowest ask pinned to bottom */}
          <div className="flex-1 flex flex-col justify-end overflow-hidden min-h-0">
            {displayAsks.map((ask, i) => (
              <BookRow key={`ask-${ask.price}-${i}`} level={ask} side="ask" maxTotal={maxAskTotal} />
            ))}
          </div>

          {/* Spread row */}
          <div className="flex items-center justify-center px-3 py-1.5 border-y border-gray-800 flex-shrink-0 bg-[#0a0a0a]">
            <span className="text-gray-400 text-xs font-mono">
              {spread > 0 ? (
                <>
                  Spread: ₹{spread.toFixed(2)}{' '}
                  <span className="text-gray-500">({spreadPct.toFixed(3)}%)</span>
                </>
              ) : midPrice > 0 ? (
                `₹${midPrice.toFixed(2)}`
              ) : (
                '—'
              )}
            </span>
          </div>

          {/* Bids section — fills bottom half */}
          <div className="flex-1 overflow-hidden min-h-0">
            {displayBids.map((bid, i) => (
              <BookRow key={`bid-${bid.price}-${i}`} level={bid} side="bid" maxTotal={maxBidTotal} />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
