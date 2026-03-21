'use client'

import { useState, useCallback } from 'react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { DEFAULT_USER_ID } from '@/lib/constants'
import { cn } from '@/lib/utils'
import { MovingBorderButton } from '@/components/ui/moving-border'

interface OrderFormProps {
  market: string
}

type Side = 'buy' | 'sell'

const PCT_BUTTONS = [25, 50, 75, 100]

// Simulated balance for percentage buttons
const SIMULATED_BALANCE = 10000

export function OrderForm({ market }: OrderFormProps) {
  const [side, setSide] = useState<Side>('buy')
  const [price, setPrice] = useState('')
  const [quantity, setQuantity] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const total = price && quantity
    ? (parseFloat(price) * parseFloat(quantity)).toFixed(2)
    : ''

  const handlePctClick = useCallback(
    (pct: number) => {
      if (!price || parseFloat(price) <= 0) {
        toast.error('Enter a price first')
        return
      }
      const maxQty = (SIMULATED_BALANCE * pct) / 100 / parseFloat(price)
      setQuantity(maxQty.toFixed(4))
    },
    [price]
  )

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault()
      if (!price || !quantity) {
        toast.error('Please enter price and quantity')
        return
      }
      const p = parseFloat(price)
      const q = parseFloat(quantity)
      if (isNaN(p) || p <= 0) {
        toast.error('Invalid price')
        return
      }
      if (isNaN(q) || q <= 0) {
        toast.error('Invalid quantity')
        return
      }

      setIsSubmitting(true)
      try {
        await api.createOrder({
          market,
          price,
          quantity,
          side,
          userId: DEFAULT_USER_ID,
        })
        toast.success(`${side === 'buy' ? 'Buy' : 'Sell'} order placed at ${price}`, {
          description: `${quantity} × ${market.split('_')[0]}`,
        })
        setPrice('')
        setQuantity('')
      } catch (err) {
        toast.error('Order failed', {
          description: err instanceof Error ? err.message : 'Unknown error',
        })
      } finally {
        setIsSubmitting(false)
      }
    },
    [market, price, quantity, side]
  )

  const baseAsset = market.split('_')[0]

  return (
    <div className="flex h-full flex-col p-3">
      {/* Buy / Sell Tab Switcher */}
      <div className="mb-3 flex rounded-lg bg-exchange-bg p-[2px]">
        <button
          onClick={() => setSide('buy')}
          className={cn(
            'flex-1 rounded-md py-1.5 text-sm font-semibold transition-all',
            side === 'buy'
              ? 'bg-buy text-white shadow-sm'
              : 'text-text-secondary hover:text-text-primary'
          )}
        >
          Buy
        </button>
        <button
          onClick={() => setSide('sell')}
          className={cn(
            'flex-1 rounded-md py-1.5 text-sm font-semibold transition-all',
            side === 'sell'
              ? 'bg-sell text-white shadow-sm'
              : 'text-text-secondary hover:text-text-primary'
          )}
        >
          Sell
        </button>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-2">
        {/* Price Input */}
        <div className="flex flex-col gap-1">
          <label className="text-[10px] font-medium uppercase tracking-wider text-text-secondary">
            Price (INR)
          </label>
          <div className="flex items-center rounded-md border border-exchange-border bg-exchange-bg px-3 py-2 focus-within:border-accent transition-colors">
            <input
              type="number"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder="0.00"
              step="0.01"
              min="0"
              className="w-full bg-transparent text-sm font-mono text-text-primary placeholder:text-text-muted focus:outline-none"
            />
            <span className="ml-2 shrink-0 text-[10px] font-medium text-text-secondary">INR</span>
          </div>
        </div>

        {/* Quantity Input */}
        <div className="flex flex-col gap-1">
          <label className="text-[10px] font-medium uppercase tracking-wider text-text-secondary">
            Amount ({baseAsset})
          </label>
          <div className="flex items-center rounded-md border border-exchange-border bg-exchange-bg px-3 py-2 focus-within:border-accent transition-colors">
            <input
              type="number"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder="0.0000"
              step="0.0001"
              min="0"
              className="w-full bg-transparent text-sm font-mono text-text-primary placeholder:text-text-muted focus:outline-none"
            />
            <span className="ml-2 shrink-0 text-[10px] font-medium text-text-secondary">{baseAsset}</span>
          </div>
        </div>

        {/* Percentage Buttons */}
        <div className="flex gap-1">
          {PCT_BUTTONS.map((pct) => (
            <button
              key={pct}
              type="button"
              onClick={() => handlePctClick(pct)}
              className="flex-1 rounded border border-exchange-border bg-exchange-bg py-1 text-[10px] font-medium text-text-secondary transition-colors hover:border-accent hover:text-accent"
            >
              {pct}%
            </button>
          ))}
        </div>

        {/* Total Display */}
        <div className="flex items-center justify-between rounded-md border border-exchange-border bg-exchange-bg px-3 py-2">
          <span className="text-[10px] text-text-secondary uppercase tracking-wider">Total</span>
          <span className="text-sm font-mono text-text-primary">
            {total ? `${parseFloat(total).toLocaleString('en-IN', { maximumFractionDigits: 2 })} INR` : '—'}
          </span>
        </div>

        {/* Submit Button */}
        <MovingBorderButton
          type="submit"
          disabled={isSubmitting}
          containerClassName={cn(
            'mt-1 h-10 w-full rounded-lg border',
            side === 'buy' ? 'border-buy/40' : 'border-sell/40'
          )}
          className={cn(
            'font-semibold text-white',
            side === 'buy'
              ? 'bg-buy hover:bg-buy/90'
              : 'bg-sell hover:bg-sell/90'
          )}
          borderClassName={cn(
            side === 'buy'
              ? '[--color:#00c074]'
              : '[--color:#f03960]'
          )}
          duration={side === 'buy' ? 2000 : 1500}
        >
          {isSubmitting ? (
            <span className="flex items-center gap-2">
              <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
              Placing...
            </span>
          ) : (
            `${side === 'buy' ? 'Buy' : 'Sell'} ${baseAsset}`
          )}
        </MovingBorderButton>
      </form>
    </div>
  )
}
