'use client'

import dynamic from 'next/dynamic'
import { Header } from './Header'
import { OrderBook } from '@/components/orderbook/OrderBook'
import { TradeHistory } from '@/components/trades/TradeHistory'
import { OrderForm } from '@/components/orders/OrderForm'
import { OpenOrders } from '@/components/orders/OpenOrders'
import { BorderBeam } from '@/components/ui/border-beam'

// Dynamic import for chart to avoid SSR issues with lightweight-charts
const TradingChart = dynamic(
  () => import('@/components/chart/TradingChart').then((m) => m.TradingChart),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-exchange-border border-t-accent" />
          <span className="text-xs text-text-secondary">Loading chart...</span>
        </div>
      </div>
    ),
  }
)

interface TradingLayoutProps {
  market: string
}

interface PanelProps {
  children: React.ReactNode
  className?: string
  beamDuration?: number
  beamDelay?: number
  colorFrom?: string
  colorTo?: string
}

function Panel({
  children,
  className = '',
  beamDuration = 15,
  beamDelay = 0,
  colorFrom = '#7c3aed',
  colorTo = '#06b6d4',
}: PanelProps) {
  return (
    <div
      className={`relative overflow-hidden rounded-lg border border-exchange-border bg-exchange-panel ${className}`}
    >
      <BorderBeam
        duration={beamDuration}
        delay={beamDelay}
        colorFrom={colorFrom}
        colorTo={colorTo}
      />
      {children}
    </div>
  )
}

export function TradingLayout({ market }: TradingLayoutProps) {
  return (
    <div className="flex h-screen flex-col overflow-hidden bg-exchange-bg">
      {/* Header */}
      <Panel className="rounded-none border-x-0 border-t-0" beamDuration={20} colorFrom="#7c3aed" colorTo="#06b6d4">
        <Header market={market} />
      </Panel>

      {/* Main trading area */}
      <div className="flex flex-1 overflow-hidden p-2 gap-2">
        {/* Left column: Chart + Order Form */}
        <div className="flex flex-1 flex-col gap-2 min-w-0">
          {/* Chart */}
          <Panel className="flex-1" beamDuration={18} beamDelay={2} colorFrom="#7c3aed" colorTo="#0ea5e9">
            <TradingChart market={market} />
          </Panel>

          {/* Order Form */}
          <Panel className="shrink-0" beamDuration={12} beamDelay={4} colorFrom="#00c074" colorTo="#7c3aed">
            <OrderForm market={market} />
          </Panel>
        </div>

        {/* Middle column: Order Book */}
        <Panel className="w-64 shrink-0 overflow-hidden" beamDuration={10} beamDelay={0} colorFrom="#f03960" colorTo="#7c3aed">
          <OrderBook market={market} />
        </Panel>

        {/* Right column: Trade History */}
        <Panel className="w-56 shrink-0 overflow-hidden" beamDuration={14} beamDelay={6} colorFrom="#06b6d4" colorTo="#7c3aed">
          <TradeHistory market={market} />
        </Panel>
      </div>

      {/* Open Orders - bottom panel */}
      <Panel className="mx-2 mb-2 shrink-0 rounded-lg" beamDuration={25} beamDelay={8} colorFrom="#7c3aed" colorTo="#f59e0b">
        <OpenOrders market={market} />
      </Panel>
    </div>
  )
}
