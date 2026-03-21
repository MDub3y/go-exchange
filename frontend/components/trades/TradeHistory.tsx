'use client'

import { useTrades } from '@/hooks/useTrades'
import { formatPrice } from '@/lib/utils'
import { cn } from '@/lib/utils'
import { motion, AnimatePresence } from 'framer-motion'

interface TradeHistoryProps {
  market: string
}

function formatTime(timestamp: number): string {
  const d = new Date(timestamp)
  return d.toLocaleTimeString('en-US', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

export function TradeHistory({ market }: TradeHistoryProps) {
  const { trades, isLoading } = useTrades(market)

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Header */}
      <div className="border-b border-exchange-border px-2 py-2">
        <h3 className="text-xs font-semibold text-text-secondary tracking-wider uppercase">
          Recent Trades
        </h3>
      </div>

      {/* Column Headers */}
      <div className="flex items-center border-b border-exchange-border px-2 py-1">
        <span className="w-[38%] text-left text-[10px] font-medium text-text-muted uppercase tracking-wider">
          Price
        </span>
        <span className="w-[30%] text-right text-[10px] font-medium text-text-muted uppercase tracking-wider">
          Qty
        </span>
        <span className="w-[32%] text-right text-[10px] font-medium text-text-muted uppercase tracking-wider">
          Time
        </span>
      </div>

      {/* Trades List */}
      <div className="flex-1 overflow-y-auto">
        {isLoading && trades.length === 0 ? (
          <div className="flex h-full items-center justify-center">
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-exchange-border border-t-accent" />
          </div>
        ) : trades.length === 0 ? (
          <div className="flex h-full items-center justify-center">
            <span className="text-xs text-text-muted">Waiting for trades...</span>
          </div>
        ) : (
          <AnimatePresence initial={false}>
            {trades.map((trade) => (
              <motion.div
                key={`${trade.id}-${trade.timestamp}`}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.15 }}
                className="flex items-center px-2 py-[2px] text-xs font-mono hover:bg-white/5"
                style={{ height: '18px' }}
              >
                <span
                  className={cn(
                    'w-[38%] text-left',
                    trade.isBuyerMaker ? 'text-sell' : 'text-buy'
                  )}
                >
                  {formatPrice(parseFloat(trade.price))}
                </span>
                <span className="w-[30%] text-right text-text-primary">
                  {parseFloat(trade.qty).toFixed(4)}
                </span>
                <span className="w-[32%] text-right text-text-secondary">
                  {formatTime(trade.timestamp)}
                </span>
              </motion.div>
            ))}
          </AnimatePresence>
        )}
      </div>
    </div>
  )
}
