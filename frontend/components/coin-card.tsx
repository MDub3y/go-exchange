'use client'

interface CoinCardProps {
  symbol: string
  name: string
  price: string
  change: string
  icon: string
}

export default function CoinCard({ symbol, name, price, change, icon }: CoinCardProps) {
  const isPositive = change.startsWith('+') || (!change.startsWith('-') && parseFloat(change) > 0)

  return (
    <div className="flex items-center justify-between px-3 py-2 hover:bg-[#1f1f1f] cursor-pointer rounded transition-colors">
      <div className="flex items-center gap-2 min-w-0">
        <span className="text-xl">{icon}</span>
        <div className="min-w-0">
          <div className="text-white text-sm font-bold">{symbol}</div>
          <div className="text-gray-400 text-xs truncate">{name}</div>
        </div>
      </div>
      <div className="text-right flex-shrink-0 ml-2">
        <div className="text-white text-sm font-medium">{price}</div>
        <div className={`text-xs font-medium ${isPositive ? 'text-green-400' : 'text-red-400'}`}>
          {change}
        </div>
      </div>
    </div>
  )
}
