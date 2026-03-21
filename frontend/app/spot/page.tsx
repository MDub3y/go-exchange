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
      <Navigation />
      <TradingHeader market={MARKET} />
      <div className="flex flex-1 h-[calc(100vh-116px)] overflow-hidden mt-14">
        <div className="flex-1 flex flex-col min-w-0">
          <TradingChart market={MARKET} />
          <AccountTabs market={MARKET} />
        </div>
        <div className="w-72 border-l border-gray-800 flex-shrink-0">
          <OrderBook market={MARKET} />
        </div>
        <div className="w-56 border-l border-gray-800 flex-shrink-0">
          <TradesList market={MARKET} />
        </div>
        <div className="w-64 border-l border-gray-800 flex-shrink-0">
          <TradingPanel market={MARKET} />
        </div>
      </div>
    </div>
  )
}
