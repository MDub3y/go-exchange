'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { useOrderBook } from '@/hooks/useOrderBook'

interface TradingPanelProps {
  market: string
}

type Side = 'buy' | 'sell'
type OrderType = 'limit' | 'market' | 'conditional'

export default function TradingPanel({ market }: TradingPanelProps) {
  const [activeSide, setActiveSide] = useState<Side>('buy')
  const [orderType, setOrderType] = useState<OrderType>('limit')
  const [price, setPrice] = useState('')
  const [quantity, setQuantity] = useState('')
  const [postOnly, setPostOnly] = useState(false)
  const [ioc, setIoc] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const { midPrice } = useOrderBook(market)

  const orderValue =
    price && quantity
      ? (parseFloat(price) * parseFloat(quantity)).toFixed(2)
      : midPrice > 0 && quantity
      ? (midPrice * parseFloat(quantity)).toFixed(2)
      : '0.00'

  const handleSubmit = async () => {
    const p = price || (midPrice > 0 ? midPrice.toFixed(2) : '')
    if (!p || !quantity) {
      toast.error('Please enter price and quantity')
      return
    }

    setIsSubmitting(true)
    try {
      await api.createOrder({
        market,
        price: p,
        quantity,
        side: activeSide,
        userId: '1',
      })
      toast.success(`${activeSide === 'buy' ? 'Buy' : 'Sell'} order placed successfully`)
      setQuantity('')
      setPrice('')
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Order failed'
      toast.error(msg)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div id="trading-panel" className="flex flex-col h-full bg-[#0a0a0a] overflow-hidden">
      {/* Header */}
      <div className="px-3 py-2.5 border-b border-gray-800 flex-shrink-0">
        <span className="text-white font-semibold text-sm">Place Order</span>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {/* Buy/Sell Tabs */}
        <div className="flex rounded-lg overflow-hidden border border-gray-700">
          <button
            onClick={() => setActiveSide('buy')}
            className={`flex-1 py-2 text-sm font-semibold transition-colors ${
              activeSide === 'buy'
                ? 'bg-green-600 text-white'
                : 'bg-transparent text-gray-400 hover:text-white'
            }`}
          >
            Buy
          </button>
          <button
            onClick={() => setActiveSide('sell')}
            className={`flex-1 py-2 text-sm font-semibold transition-colors ${
              activeSide === 'sell'
                ? 'bg-red-600 text-white'
                : 'bg-transparent text-gray-400 hover:text-white'
            }`}
          >
            Sell
          </button>
        </div>

        {/* Order Type */}
        <div className="flex gap-1">
          {(['limit', 'market', 'conditional'] as OrderType[]).map((type) => (
            <button
              key={type}
              onClick={() => setOrderType(type)}
              className={`flex-1 py-1 text-xs rounded capitalize transition-colors ${
                orderType === type
                  ? 'bg-[#374151] text-white'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              {type}
            </button>
          ))}
        </div>

        {/* Balance */}
        <div className="text-xs text-gray-500">
          Available: <span className="text-gray-400">— INR</span>
        </div>

        {/* Price Input */}
        {orderType !== 'market' && (
          <div>
            <label className="block text-xs text-gray-500 mb-1">Price</label>
            <div className="relative">
              <input
                type="number"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder={midPrice > 0 ? midPrice.toFixed(2) : 'Enter price'}
                className="w-full bg-[#1f2937] border border-gray-700 rounded px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-gray-500 pr-16"
              />
              <div className="absolute right-2 top-1/2 -translate-y-1/2 flex gap-1">
                <button
                  onClick={() => setPrice(midPrice > 0 ? midPrice.toFixed(2) : '')}
                  className="text-xs text-blue-400 hover:text-blue-300"
                >
                  Mid
                </button>
                <span className="text-gray-600">|</span>
                <button
                  onClick={() => setPrice(midPrice > 0 ? midPrice.toFixed(2) : '')}
                  className="text-xs text-blue-400 hover:text-blue-300"
                >
                  BBO
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Quantity Input */}
        <div>
          <label className="block text-xs text-gray-500 mb-1">
            Qty ({market.split('_')[0]})
          </label>
          <div className="relative">
            <input
              type="number"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder="0.00"
              className="w-full bg-[#1f2937] border border-gray-700 rounded px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-gray-500 pr-14"
            />
            <button
              onClick={() => setQuantity('100')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-blue-400 hover:text-blue-300"
            >
              100%
            </button>
          </div>
        </div>

        {/* Order Value */}
        <div className="text-xs text-gray-500">
          Order Value:{' '}
          <span className="text-gray-300 font-mono">
            {parseFloat(orderValue) > 0 ? `₹${parseFloat(orderValue).toLocaleString()}` : '—'} INR
          </span>
        </div>

        {/* Options Row */}
        <div className="flex gap-4">
          <label className="flex items-center gap-1.5 text-xs text-gray-400 cursor-pointer">
            <input
              type="checkbox"
              checked={postOnly}
              onChange={(e) => setPostOnly(e.target.checked)}
              className="w-3 h-3 rounded border-gray-600 bg-[#1f2937] accent-blue-500"
            />
            Post Only
          </label>
          <label className="flex items-center gap-1.5 text-xs text-gray-400 cursor-pointer">
            <input
              type="checkbox"
              checked={ioc}
              onChange={(e) => setIoc(e.target.checked)}
              className="w-3 h-3 rounded border-gray-600 bg-[#1f2937] accent-blue-500"
            />
            IOC
          </label>
        </div>

        {/* Submit Button */}
        <button
          onClick={handleSubmit}
          disabled={isSubmitting}
          className={`w-full py-2.5 rounded text-sm font-semibold text-white transition-colors disabled:opacity-60 disabled:cursor-not-allowed ${
            activeSide === 'buy'
              ? 'bg-green-600 hover:bg-green-700'
              : 'bg-red-600 hover:bg-red-700'
          }`}
        >
          {isSubmitting
            ? 'Placing...'
            : activeSide === 'buy'
            ? 'Place Buy Order'
            : 'Place Sell Order'}
        </button>
      </div>
    </div>
  )
}
