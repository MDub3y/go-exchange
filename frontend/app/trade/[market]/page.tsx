import { TradingLayout } from '@/components/layout/TradingLayout'

interface TradePageProps {
  params: {
    market: string
  }
}

export default function TradePage({ params }: TradePageProps) {
  return <TradingLayout market={params.market} />
}

export function generateStaticParams() {
  return [{ market: 'TATA_INR' }]
}
