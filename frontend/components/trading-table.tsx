'use client'

import { useState, useEffect, useCallback } from 'react'
import MiniChart from './mini-chart'

interface MarketRow {
  rank: number
  name: string
  symbol: string
  price: number
  change24h: number
  volume24h: number
  marketCap: number
  chartData: number[]
  icon: string
}

function generateChartData(base: number, trend: 'up' | 'down' | 'volatile'): number[] {
  const points: number[] = []
  let current = base
  for (let i = 0; i < 20; i++) {
    const change = (Math.random() - (trend === 'down' ? 0.55 : trend === 'up' ? 0.45 : 0.5)) * base * 0.02
    current = Math.max(current + change, base * 0.8)
    points.push(current)
  }
  return points
}

const initialMarkets: MarketRow[] = [
  { rank: 1, name: 'Tata Motors', symbol: 'TATA', price: 942.50, change24h: 3.24, volume24h: 1_234_567, marketCap: 31_200_000_000, chartData: generateChartData(942, 'up'), icon: '🏭' },
  { rank: 2, name: 'Reliance Industries', symbol: 'RELIANCE', price: 2890.00, change24h: 1.15, volume24h: 3_456_789, marketCap: 195_000_000_000, chartData: generateChartData(2890, 'up'), icon: '⚡' },
  { rank: 3, name: 'Infosys Ltd', symbol: 'INFOSYS', price: 1654.30, change24h: -0.82, volume24h: 987_654, marketCap: 68_000_000_000, chartData: generateChartData(1654, 'down'), icon: '💻' },
  { rank: 4, name: 'HDFC Bank', symbol: 'HDFC', price: 1723.60, change24h: 0.67, volume24h: 2_345_678, marketCap: 131_000_000_000, chartData: generateChartData(1723, 'volatile'), icon: '🏦' },
  { rank: 5, name: 'TCS', symbol: 'TCS', price: 3812.00, change24h: 2.11, volume24h: 1_876_543, marketCap: 139_000_000_000, chartData: generateChartData(3812, 'up'), icon: '🖥️' },
  { rank: 6, name: 'Wipro Ltd', symbol: 'WIPRO', price: 487.90, change24h: 8.42, volume24h: 4_567_890, marketCap: 26_400_000_000, chartData: generateChartData(487, 'up'), icon: '📈' },
  { rank: 7, name: 'Bajaj Finance', symbol: 'BAJAJ', price: 6891.50, change24h: -1.23, volume24h: 567_890, marketCap: 41_500_000_000, chartData: generateChartData(6891, 'down'), icon: '💰' },
  { rank: 8, name: 'Maruti Suzuki', symbol: 'MARUTI', price: 10234.00, change24h: 4.95, volume24h: 345_678, marketCap: 30_700_000_000, chartData: generateChartData(10234, 'up'), icon: '🚗' },
  { rank: 9, name: 'ITC Ltd', symbol: 'ITC', price: 456.20, change24h: -2.34, volume24h: 6_789_012, marketCap: 56_800_000_000, chartData: generateChartData(456, 'down'), icon: '🌿' },
  { rank: 10, name: 'Adani Enterprises', symbol: 'ADANI', price: 2341.00, change24h: 6.18, volume24h: 2_109_876, marketCap: 26_600_000_000, chartData: generateChartData(2341, 'volatile'), icon: '🏗️' },
]

function formatVolume(n: number): string {
  if (n >= 1_000_000_000) return `₹${(n / 1_000_000_000).toFixed(2)}B`
  if (n >= 1_000_000) return `₹${(n / 1_000_000).toFixed(2)}M`
  if (n >= 1_000) return `₹${(n / 1_000).toFixed(2)}K`
  return `₹${n.toFixed(2)}`
}

export default function TradingTable() {
  const [markets, setMarkets] = useState<MarketRow[]>(initialMarkets)

  const updatePrices = useCallback(() => {
    setMarkets((prev) =>
      prev.map((m) => {
        const change = (Math.random() - 0.5) * m.price * 0.003
        const newPrice = Math.max(m.price + change, m.price * 0.5)
        const newChart = [...m.chartData.slice(1), newPrice]
        return { ...m, price: newPrice, chartData: newChart }
      })
    )
  }, [])

  useEffect(() => {
    const interval = setInterval(updatePrices, 2000)
    return () => clearInterval(interval)
  }, [updatePrices])

  return (
    <div className="bg-[#1f1f1f] rounded-xl border border-gray-800 overflow-hidden">
      <div className="px-4 py-3 border-b border-gray-800">
        <h2 className="text-white font-semibold">Markets</h2>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-gray-500 text-xs border-b border-gray-800">
              <th className="text-left px-4 py-2.5 font-medium">#</th>
              <th className="text-left px-4 py-2.5 font-medium">Name</th>
              <th className="text-right px-4 py-2.5 font-medium">Price</th>
              <th className="text-right px-4 py-2.5 font-medium">24h Change</th>
              <th className="text-right px-4 py-2.5 font-medium">24h Volume</th>
              <th className="text-right px-4 py-2.5 font-medium">Market Cap</th>
              <th className="text-right px-4 py-2.5 font-medium">Last 7 Days</th>
            </tr>
          </thead>
          <tbody>
            {markets.map((market) => (
              <tr
                key={market.symbol}
                className="border-b border-gray-800/50 hover:bg-[#1f1f1f]/80 cursor-pointer transition-colors"
              >
                <td className="px-4 py-3 text-gray-500">{market.rank}</td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span className="text-base">{market.icon}</span>
                    <div>
                      <div className="text-white font-medium">{market.symbol}</div>
                      <div className="text-gray-500 text-xs">{market.name}</div>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 text-right text-white font-mono">
                  ₹{market.price.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </td>
                <td className={`px-4 py-3 text-right font-medium ${market.change24h >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                  {market.change24h >= 0 ? '+' : ''}{market.change24h.toFixed(2)}%
                </td>
                <td className="px-4 py-3 text-right text-gray-300">{formatVolume(market.volume24h)}</td>
                <td className="px-4 py-3 text-right text-gray-300">{formatVolume(market.marketCap)}</td>
                <td className="px-4 py-3 flex justify-end">
                  <MiniChart data={market.chartData} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
