'use client'

import CoinCard from './coin-card'

const newListings = [
  { symbol: 'TATA', name: 'Tata Motors', price: '₹942.50', change: '+3.24%', icon: '🏭' },
  { symbol: 'RELIANCE', name: 'Reliance Ind.', price: '₹2,890.00', change: '+1.15%', icon: '⚡' },
  { symbol: 'INFOSYS', name: 'Infosys Ltd', price: '₹1,654.30', change: '-0.82%', icon: '💻' },
  { symbol: 'HDFC', name: 'HDFC Bank', price: '₹1,723.60', change: '+0.67%', icon: '🏦' },
  { symbol: 'TCS', name: 'Tata Consult.', price: '₹3,812.00', change: '+2.11%', icon: '🖥️' },
]

const topGainers = [
  { symbol: 'WIPRO', name: 'Wipro Ltd', price: '₹487.90', change: '+8.42%', icon: '📈' },
  { symbol: 'ADANI', name: 'Adani Ent.', price: '₹2,341.00', change: '+6.18%', icon: '🏗️' },
  { symbol: 'BAJAJ', name: 'Bajaj Finance', price: '₹6,891.50', change: '+5.73%', icon: '💰' },
  { symbol: 'MARUTI', name: 'Maruti Suzuki', price: '₹10,234.00', change: '+4.95%', icon: '🚗' },
  { symbol: 'ITC', name: 'ITC Ltd', price: '₹456.20', change: '+4.31%', icon: '🌿' },
]

const popular = [
  { symbol: 'TATA', name: 'Tata Motors', price: '₹942.50', change: '+3.24%', icon: '🏭' },
  { symbol: 'NIFTY', name: 'Nifty 50 ETF', price: '₹21,890.00', change: '+0.89%', icon: '📊' },
  { symbol: 'SENSEX', name: 'Sensex ETF', price: '₹72,340.00', change: '+0.54%', icon: '📉' },
  { symbol: 'GOLD', name: 'Gold ETF', price: '₹6,234.00', change: '-0.12%', icon: '🥇' },
  { symbol: 'SILVER', name: 'Silver ETF', price: '₹78.40', change: '+1.23%', icon: '🥈' },
]

const columns = [
  { label: 'New', data: newListings },
  { label: 'Top Gainers', data: topGainers },
  { label: 'Popular', data: popular },
]

export default function MarketOverview() {
  return (
    <div className="grid grid-cols-3 gap-4 mb-6">
      {columns.map((col, colIdx) => (
        <div
          key={col.label}
          className="bg-[#1f1f1f] rounded-xl border border-gray-800 overflow-hidden"
          style={{ animationDelay: `${colIdx * 100}ms` }}
        >
          <div className="px-3 py-2.5 border-b border-gray-800">
            <h3 className="text-white font-semibold text-sm">{col.label}</h3>
          </div>
          <div className="px-1 py-1 flex justify-between text-xs text-gray-500 border-b border-gray-800/50 px-3">
            <span>Name</span>
            <div className="flex gap-8">
              <span>Price</span>
              <span>Change</span>
            </div>
          </div>
          <div>
            {col.data.map((coin, i) => (
              <div
                key={coin.symbol}
                className="animate-slide-in"
                style={{ animationDelay: `${colIdx * 100 + i * 50}ms`, opacity: 0 }}
              >
                <CoinCard {...coin} />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
