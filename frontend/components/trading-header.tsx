'use client'

import { useOrderBook } from '@/hooks/useOrderBook'

interface TradingHeaderProps {
  market: string
}

function formatMarket(market: string): { base: string; quote: string } {
  const [base, quote] = market.split('_')
  return { base: base || market, quote: quote || '' }
}

export default function TradingHeader({ market }: TradingHeaderProps) {
  const { midPrice, spread, spreadPct } = useOrderBook(market)
  const { base, quote } = formatMarket(market)

  // Simulated 24h stats
  const simulatedChange = 3.24
  const simulatedHigh = midPrice > 0 ? midPrice * 1.035 : 0
  const simulatedLow = midPrice > 0 ? midPrice * 0.967 : 0
  const simulatedVolume = 1_234_567

  const isPositive = simulatedChange >= 0

  return (
    <div className="h-[60px] bg-[#0a0a0a] border-b border-gray-800 flex items-center px-4 gap-6 overflow-x-auto">
      {/* Market Pair */}
      <div className="flex items-center gap-2 flex-shrink-0">
        <div>
          <div className="flex items-center gap-1.5">
            <span className="text-white font-bold text-base">
              {base}
              <span className="text-gray-400 font-normal"> / {quote}</span>
            </span>
            <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </div>
        </div>
      </div>

      {/* Divider */}
      <div className="h-8 w-px bg-gray-800 flex-shrink-0" />

      {/* Price */}
      <div className="flex-shrink-0">
        <div className={`text-xl font-bold ${isPositive ? 'text-green-400' : 'text-red-400'}`}>
          {midPrice > 0 ? `₹${midPrice.toFixed(2)}` : '—'}
        </div>
        <div className={`text-xs ${isPositive ? 'text-green-400' : 'text-red-400'}`}>
          {isPositive ? '+' : ''}{simulatedChange.toFixed(2)}%
        </div>
      </div>

      {/* Stats */}
      <div className="flex items-center gap-6 text-xs">
        <div className="flex-shrink-0">
          <div className="text-gray-500">24h High</div>
          <div className="text-white font-mono">{simulatedHigh > 0 ? `₹${simulatedHigh.toFixed(2)}` : '—'}</div>
        </div>
        <div className="flex-shrink-0">
          <div className="text-gray-500">24h Low</div>
          <div className="text-white font-mono">{simulatedLow > 0 ? `₹${simulatedLow.toFixed(2)}` : '—'}</div>
        </div>
        <div className="flex-shrink-0">
          <div className="text-gray-500">24h Volume</div>
          <div className="text-white font-mono">₹{simulatedVolume.toLocaleString()}</div>
        </div>
        <div className="flex-shrink-0">
          <div className="text-gray-500">Spread</div>
          <div className="text-white font-mono">
            {spread > 0 ? `₹${spread.toFixed(2)} (${spreadPct.toFixed(3)}%)` : '—'}
          </div>
        </div>
      </div>

      {/* Right: Buy/Sell buttons */}
      <div className="ml-auto flex items-center gap-2 flex-shrink-0">
        <button
          className="bg-green-600 hover:bg-green-700 text-white text-sm font-medium px-4 py-1.5 rounded transition-colors"
          onClick={() => document.getElementById('trading-panel')?.scrollIntoView({ behavior: 'smooth' })}
        >
          Buy
        </button>
        <button
          className="bg-red-600 hover:bg-red-700 text-white text-sm font-medium px-4 py-1.5 rounded transition-colors"
          onClick={() => document.getElementById('trading-panel')?.scrollIntoView({ behavior: 'smooth' })}
        >
          Sell
        </button>
      </div>
    </div>
  )
}
