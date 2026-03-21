'use client'

import React, { useRef, useEffect, useState, useCallback } from 'react'
import { wsManager } from '@/lib/websocket'
import { api } from '@/lib/api'
import type { WSDepthData } from '@/types'

// ─── Constants ────────────────────────────────────────────────────────────────

const MAX_LEVELS = 14     // rows per side
const TICK        = 0.1   // round displayed prices to this

// ─── Types ───────────────────────────────────────────────────────────────────

interface Level {
  price: string   // string key — stable identity of the row
  qty:   number
  total: number   // cumulative total (for depth bar width)
}

// ─── Memoised row ─────────────────────────────────────────────────────────────
// React.memo with a custom comparator: a row only re-renders when its own
// qty, cumulative total, or the max total (which drives the bar width) changes.
// Price never changes for a given row (it's the stable key).

const BookRow = React.memo(
  function BookRow({
    price,
    qty,
    total,
    maxTotal,
    side,
  }: {
    price:    string
    qty:      number
    total:    number
    maxTotal: number
    side:     'ask' | 'bid'
  }) {
    const pct    = maxTotal > 0 ? Math.min((total / maxTotal) * 100, 100) : 0
    const isAsk  = side === 'ask'
    const color  = isAsk ? 'rgba(239,68,68,0.13)' : 'rgba(16,185,129,0.13)'
    const dir    = isAsk ? 'to left' : 'to right'

    return (
      <div
        className="grid grid-cols-3 items-center px-3 h-[18px] text-xs font-mono
                   cursor-pointer select-none hover:bg-white/[0.04]"
        style={{
          // Only the background depth bar animates — the text snaps to new value.
          background: `linear-gradient(${dir}, ${color} ${pct}%, transparent ${pct}%)`,
          transition: 'background 0.18s linear',
        }}
      >
        <span className={isAsk ? 'text-red-400' : 'text-green-400'}>
          {parseFloat(price).toFixed(TICK < 1 ? 1 : 0)}
        </span>
        <span className="text-right text-gray-300 tabular-nums">{qty.toFixed(1)}</span>
        <span className="text-right text-gray-500 tabular-nums">{total.toFixed(1)}</span>
      </div>
    )
  },
  // Custom equality: skip re-render if nothing the row displays has changed.
  (prev, next) =>
    prev.qty      === next.qty   &&
    prev.total    === next.total &&
    prev.maxTotal === next.maxTotal,
)

// ─── Internal helpers ─────────────────────────────────────────────────────────

function buildLevels(
  map:    Map<string, number>,
  side:   'bid' | 'ask',
  limit:  number,
): Level[] {
  const entries = Array.from(map.entries()).filter(([, q]) => q > 0)

  entries.sort(([a], [b]) =>
    side === 'bid'
      ? parseFloat(b) - parseFloat(a)
      : parseFloat(a) - parseFloat(b),
  )

  const top = entries.slice(0, limit)
  let running = 0

  return top.map(([price, qty]) => {
    running += qty
    return { price, qty, total: running }
  })
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function OrderBook({ market }: { market: string }) {
  // Internal maps — mutated in-place; never stored in React state directly.
  const bidsMap = useRef<Map<string, number>>(new Map())
  const asksMap = useRef<Map<string, number>>(new Map())

  // Only what the DOM needs.
  const [bids,    setBids]    = useState<Level[]>([])
  const [asks,    setAsks]    = useState<Level[]>([])
  const [mid,     setMid]     = useState(0)
  const [spread,  setSpread]  = useState(0)
  const [loading, setLoading] = useState(true)

  // Recompute derived arrays and push to state.
  const flush = useCallback(() => {
    const b = buildLevels(bidsMap.current, 'bid', MAX_LEVELS)
    const a = buildLevels(asksMap.current, 'ask', MAX_LEVELS)

    const bestBid = b.length ? parseFloat(b[0].price) : 0
    const bestAsk = a.length ? parseFloat(a[0].price) : 0

    setBids(b)
    setAsks(a)
    setMid(bestBid && bestAsk ? (bestBid + bestAsk) / 2 : bestBid || bestAsk)
    setSpread(bestBid && bestAsk ? bestAsk - bestBid : 0)
    setLoading(false)
  }, [])

  useEffect(() => {
    // Reset on market change.
    bidsMap.current = new Map()
    asksMap.current = new Map()
    setLoading(true)

    // ── REST snapshot ──
    api.getDepth(market).then((snap) => {
      const bm: Map<string, number> = new Map()
      const am: Map<string, number> = new Map()
      snap.bids.forEach(([p, q]) => { const v = parseFloat(q); if (v > 0) bm.set(p, v) })
      snap.asks.forEach(([p, q]) => { const v = parseFloat(q); if (v > 0) am.set(p, v) })
      bidsMap.current = bm
      asksMap.current = am
      flush()
    }).catch(() => setLoading(false))

    // ── WS delta stream ──
    const unsub = wsManager?.subscribe(`depth@${market}`, (raw: unknown) => {
      const d = raw as WSDepthData
      let changed = false

      if (d.b) {
        d.b.forEach(([p, q]) => {
          const v = parseFloat(q)
          if (v <= 0) { bidsMap.current.delete(p) }
          else        { bidsMap.current.set(p, v)  }
          changed = true
        })
      }
      if (d.a) {
        d.a.forEach(([p, q]) => {
          const v = parseFloat(q)
          if (v <= 0) { asksMap.current.delete(p) }
          else        { asksMap.current.set(p, v)  }
          changed = true
        })
      }
      if (changed) flush()
    })

    return () => unsub?.()
  }, [market, flush])

  // ── Derived display values ─────────────────────────────────────────────────

  // Asks are rendered top-to-bottom with the LOWEST ask closest to the spread.
  // Reverse the sorted-ascending array so the cheapest ask is at the bottom.
  const displayAsks   = [...asks].reverse()
  const maxBidTotal   = bids.at(-1)?.total ?? 0
  const maxAskTotal   = asks.at(-1)?.total ?? 0

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="flex flex-col h-full bg-[#0a0a0a] overflow-hidden select-none">

      {/* ── Header ── */}
      <div className="flex items-center justify-between px-3 py-2.5 border-b border-gray-800 flex-shrink-0">
        <span className="text-white font-semibold text-sm">Order Book</span>
        <div className="flex gap-1">
          {['both','asks','bids'].map((m, i) => (
            <button
              key={m}
              className={`w-6 h-5 rounded flex flex-col justify-center items-center gap-0.5
                          ${i === 0 ? 'bg-[#374151]' : 'hover:bg-[#374151]/50'}`}
            >
              {m === 'both' && <><div className="w-4 h-0.5 bg-red-400/70 rounded"/><div className="w-4 h-0.5 bg-gray-600 rounded"/><div className="w-4 h-0.5 bg-green-400/70 rounded"/></>}
              {m === 'asks' && <><div className="w-4 h-0.5 bg-red-400/70 rounded"/><div className="w-4 h-0.5 bg-red-400/70 rounded"/><div className="w-4 h-0.5 bg-red-400/70 rounded"/></>}
              {m === 'bids' && <><div className="w-4 h-0.5 bg-green-400/70 rounded"/><div className="w-4 h-0.5 bg-green-400/70 rounded"/><div className="w-4 h-0.5 bg-green-400/70 rounded"/></>}
            </button>
          ))}
        </div>
      </div>

      {/* ── Column labels ── */}
      <div className="grid grid-cols-3 px-3 py-1 text-[10px] text-gray-500 flex-shrink-0">
        <span>Price</span><span className="text-right">Size</span><span className="text-right">Total</span>
      </div>

      {loading ? (
        <div className="flex-1 flex items-center justify-center">
          <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"/>
        </div>
      ) : (
        <div className="flex flex-col flex-1 overflow-hidden min-h-0">

          {/* ── Asks (lowest at bottom, closest to spread) ── */}
          <div className="flex-1 flex flex-col justify-end overflow-hidden min-h-0">
            {displayAsks.map((ask) => (
              <BookRow
                key={ask.price}           // ← stable key: price never changes for this row
                price={ask.price}
                qty={ask.qty}
                total={ask.total}
                maxTotal={maxAskTotal}
                side="ask"
              />
            ))}
          </div>

          {/* ── Spread ── */}
          <div className="flex items-center justify-between px-3 py-1.5
                          border-y border-gray-800 flex-shrink-0 bg-[#0a0a0a]">
            <span className="text-xs font-mono text-gray-400">
              {mid > 0 ? `₹${mid.toFixed(1)}` : '—'}
            </span>
            <span className="text-[10px] text-gray-600 font-mono">
              {spread > 0 ? `spread ₹${spread.toFixed(1)}` : ''}
            </span>
          </div>

          {/* ── Bids ── */}
          <div className="flex-1 overflow-hidden min-h-0">
            {bids.map((bid) => (
              <BookRow
                key={bid.price}           // ← stable key
                price={bid.price}
                qty={bid.qty}
                total={bid.total}
                maxTotal={maxBidTotal}
                side="bid"
              />
            ))}
          </div>

        </div>
      )}
    </div>
  )
}
