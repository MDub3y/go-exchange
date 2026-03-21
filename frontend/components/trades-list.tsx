'use client'

import { useTrades } from '@/hooks/useTrades'

interface TradesListProps {
  market: string
}

function formatTime(ts: number): string {
  const d = new Date(ts)
  const hh = d.getHours().toString().padStart(2, '0')
  const mm = d.getMinutes().toString().padStart(2, '0')
  const ss = d.getSeconds().toString().padStart(2, '0')
  return `${hh}:${mm}:${ss}`
}

export default function TradesList({ market }: TradesListProps) {
  const { trades, isLoading } = useTrades(market)

  return (
    <div className="flex flex-col h-full bg-[#0a0a0a] overflow-hidden">
      {/* Header */}
      <div className="px-3 py-2.5 border-b border-gray-800 flex-shrink-0">
        <span className="text-white font-semibold text-sm">Recent Trades</span>
      </div>

      {/* Column headers */}
      <div className="flex items-center justify-between px-3 py-1 text-xs text-gray-500 flex-shrink-0">
        <span>Price</span>
        <span>Qty</span>
        <span>Time</span>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto min-h-0">
        {isLoading && trades.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : trades.length === 0 ? (
          <div className="flex items-center justify-center h-full text-gray-500 text-sm">
            Waiting for trades...
          </div>
        ) : (
          trades.slice(0, 20).map((trade) => {
            // isBuyerMaker = true => seller is taker, price fell => red
            // isBuyerMaker = false => buyer is taker, price rose => green
            const isGreen = !trade.isBuyerMaker
            return (
              <div
                key={`${trade.id}-${trade.timestamp}`}
                className="flex items-center justify-between px-3 h-[18px] text-xs font-mono"
              >
                <span className={isGreen ? 'text-green-400' : 'text-red-400'}>
                  {parseFloat(trade.price).toFixed(2)}
                </span>
                <span className="text-gray-300">{parseFloat(trade.qty).toFixed(4)}</span>
                <span className="text-gray-500">{formatTime(trade.timestamp)}</span>
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
