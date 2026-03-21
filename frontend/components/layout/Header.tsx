'use client'

import { useOrderBook } from '@/hooks/useOrderBook'
import { SparklesCore } from '@/components/ui/sparkles'
import { NumberTicker } from '@/components/ui/number-ticker'
import { formatPct, priceColor, cn } from '@/lib/utils'
import { IconChartBar, IconChevronDown } from '@tabler/icons-react'

interface HeaderProps {
  market: string
}

export function Header({ market }: HeaderProps) {
  const { midPrice, spread, spreadPct } = useOrderBook(market)

  const displayMarket = market.replace('_', '/')
  const [base, quote] = market.split('_')

  return (
    <header className="relative flex h-14 items-center border-b border-exchange-border bg-exchange-panel overflow-hidden">
      {/* Sparkles background */}
      <div className="pointer-events-none absolute inset-0 opacity-30">
        <SparklesCore
          particleColor="#7c3aed"
          particleDensity={20}
          minSize={0.3}
          maxSize={0.8}
          speed={0.5}
        />
      </div>

      <div className="relative z-10 flex w-full items-center px-4 gap-6">
        {/* Logo */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent/20">
            <IconChartBar className="h-5 w-5 text-accent" />
          </div>
          <span className="text-base font-bold tracking-tight text-text-primary">
            Exc<span className="text-accent">hange</span>
          </span>
        </div>

        {/* Divider */}
        <div className="h-8 w-px bg-exchange-border shrink-0" />

        {/* Market Selector */}
        <button className="flex items-center gap-2 rounded-lg border border-exchange-border bg-exchange-card px-3 py-1.5 transition-colors hover:border-accent/50 shrink-0">
          <div className="flex items-center gap-1.5">
            <span className="text-sm font-bold text-text-primary">{base}</span>
            <span className="text-sm text-text-secondary">/</span>
            <span className="text-sm text-text-secondary">{quote}</span>
          </div>
          <IconChevronDown className="h-3.5 w-3.5 text-text-secondary" />
        </button>

        {/* Price Ticker */}
        {midPrice > 0 && (
          <div className="flex items-baseline gap-2">
            <span className="text-xl font-bold font-mono text-text-primary">
              <NumberTicker value={midPrice} decimals={2} />
            </span>
            <span className={cn('text-sm font-mono', priceColor(0))}>
              {formatPct(spreadPct * -1)}
            </span>
          </div>
        )}

        {/* Stats */}
        <div className="ml-4 hidden items-center gap-6 md:flex">
          <StatItem label="Spread" value={spread.toFixed(2)} />
          <StatItem label="Spread %" value={spreadPct.toFixed(3) + '%'} />
          <StatItem label="Market" value={displayMarket} />
        </div>
      </div>
    </header>
  )
}

function StatItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
        {label}
      </span>
      <span className="text-xs font-mono text-text-secondary">{value}</span>
    </div>
  )
}
