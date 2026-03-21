import Navigation from '@/components/navigation'
import TradingHeader from '@/components/trading-header'
import TradingChart from '@/components/trading-chart'
import AccountTabs from '@/components/account-tabs'
import OrderBook from '@/components/order-book'
import TradesList from '@/components/trades-list'
import TradingPanel from '@/components/trading-panel'

const MARKET = 'TATA_INR'

export default function SpotPage() {
  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col">
      {/* Fixed navigation — takes no space in flow */}
      <Navigation />

      {/* Spacer for fixed nav (h-14 = 56px) */}
      <div className="h-14 flex-shrink-0" />

      {/* Trading header — sits just below nav */}
      <TradingHeader market={MARKET} />

      {/* Main content — fills remaining viewport */}
      {/* nav=56px + header=60px = 116px */}
      <div className="flex overflow-hidden" style={{ height: 'calc(100vh - 116px)' }}>
        {/* Chart + Account tabs */}
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          <div className="flex-1 min-h-0">
            <TradingChart market={MARKET} />
          </div>
          <div className="flex-shrink-0 border-t border-gray-800" style={{ height: '192px' }}>
            <AccountTabs market={MARKET} />
          </div>
        </div>

        {/* Order Book */}
        <div className="w-72 border-l border-gray-800 flex-shrink-0 overflow-hidden">
          <OrderBook market={MARKET} />
        </div>

        {/* Recent Trades */}
        <div className="w-56 border-l border-gray-800 flex-shrink-0 overflow-hidden">
          <TradesList market={MARKET} />
        </div>

        {/* Trading Panel */}
        <div className="w-64 border-l border-gray-800 flex-shrink-0 overflow-y-auto">
          <TradingPanel market={MARKET} />
        </div>
      </div>
    </div>
  )
}
