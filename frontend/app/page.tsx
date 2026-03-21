import Navigation from '@/components/navigation'
import HeroSection from '@/components/hero-section'
import MarketOverview from '@/components/market-overview'
import TradingTable from '@/components/trading-table'

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white">
      <Navigation />
      <HeroSection />
      <div className="container mx-auto px-4 py-6">
        <MarketOverview />
        <TradingTable />
      </div>
    </div>
  )
}
