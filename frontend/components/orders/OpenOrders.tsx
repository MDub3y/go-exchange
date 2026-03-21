'use client'

import { useState, useEffect, useCallback } from 'react'
import { toast } from 'sonner'
import { api } from '@/lib/api'
import { DEFAULT_USER_ID } from '@/lib/constants'
import { cn } from '@/lib/utils'
import type { Order } from '@/types'

interface OpenOrdersProps {
  market: string
}

const POLL_INTERVAL = 5000

export function OpenOrders({ market }: OpenOrdersProps) {
  const [orders, setOrders] = useState<Order[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [cancellingIds, setCancellingIds] = useState<Set<string>>(new Set())

  const fetchOrders = useCallback(async () => {
    try {
      const data = await api.getOpenOrders(DEFAULT_USER_ID, market)
      setOrders(data)
    } catch {
      // Silently fail on polling errors
    } finally {
      setIsLoading(false)
    }
  }, [market])

  useEffect(() => {
    fetchOrders()
    const interval = setInterval(fetchOrders, POLL_INTERVAL)
    return () => clearInterval(interval)
  }, [fetchOrders])

  const handleCancel = useCallback(
    async (orderId: string) => {
      setCancellingIds((prev) => new Set(prev).add(orderId))
      try {
        await api.cancelOrder(orderId, market)
        toast.success('Order cancelled', { description: `Order ${orderId.slice(0, 8)}...` })
        setOrders((prev) => prev.filter((o) => o.orderId !== orderId))
      } catch (err) {
        toast.error('Cancel failed', {
          description: err instanceof Error ? err.message : 'Unknown error',
        })
      } finally {
        setCancellingIds((prev) => {
          const next = new Set(prev)
          next.delete(orderId)
          return next
        })
      }
    },
    [market]
  )

  return (
    <div className="flex flex-col">
      {/* Header */}
      <div className="flex items-center gap-3 border-b border-exchange-border px-4 py-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
          Open Orders
        </h3>
        {orders.length > 0 && (
          <span className="rounded-full bg-accent/20 px-2 py-0.5 text-[10px] font-medium text-accent">
            {orders.length}
          </span>
        )}
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        {isLoading ? (
          <div className="flex items-center justify-center py-6">
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-exchange-border border-t-accent" />
          </div>
        ) : orders.length === 0 ? (
          <div className="flex items-center justify-center py-6">
            <span className="text-xs text-text-muted">No open orders</span>
          </div>
        ) : (
          <table className="w-full text-xs font-mono">
            <thead>
              <tr className="border-b border-exchange-border">
                {['Market', 'Side', 'Price', 'Qty', 'Filled', 'Action'].map((h) => (
                  <th
                    key={h}
                    className="px-4 py-2 text-left text-[10px] font-medium uppercase tracking-wider text-text-muted"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr
                  key={order.orderId}
                  className="border-b border-exchange-border/50 transition-colors hover:bg-exchange-card"
                >
                  <td className="px-4 py-2 text-text-primary">{market}</td>
                  <td className="px-4 py-2">
                    <span
                      className={cn(
                        'rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase',
                        order.side === 'buy'
                          ? 'bg-buy-dim text-buy'
                          : 'bg-sell-dim text-sell'
                      )}
                    >
                      {order.side}
                    </span>
                  </td>
                  <td className="px-4 py-2 text-text-primary">
                    {parseFloat(order.price).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </td>
                  <td className="px-4 py-2 text-text-primary">
                    {parseFloat(order.quantity).toFixed(4)}
                  </td>
                  <td className="px-4 py-2 text-text-secondary">
                    {order.filled !== undefined ? order.filled.toFixed(4) : '0.0000'}
                  </td>
                  <td className="px-4 py-2">
                    <button
                      onClick={() => handleCancel(order.orderId)}
                      disabled={cancellingIds.has(order.orderId)}
                      className="rounded border border-sell/40 bg-sell-dim px-2 py-0.5 text-[10px] font-medium text-sell transition-colors hover:bg-sell/20 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {cancellingIds.has(order.orderId) ? 'Cancelling...' : 'Cancel'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
