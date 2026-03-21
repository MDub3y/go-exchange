'use client'

import { useState, useEffect, useCallback } from 'react'
import { api } from '@/lib/api'
import type { Order } from '@/types'

interface AccountTabsProps {
  market: string
}

const TABS = [
  'Balances',
  'Positions',
  'Borrows',
  'Open Orders',
  'TWAP',
  'Fill History',
  'Order History',
  'Position History',
]

function OpenOrdersTab({ market }: { market: string }) {
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(false)

  const fetchOrders = useCallback(async () => {
    setLoading(true)
    try {
      const data = await api.getOpenOrders('1', market)
      setOrders(Array.isArray(data) ? data : [])
    } catch {
      setOrders([])
    } finally {
      setLoading(false)
    }
  }, [market])

  useEffect(() => {
    fetchOrders()
    const interval = setInterval(fetchOrders, 5000)
    return () => clearInterval(interval)
  }, [fetchOrders])

  const handleCancel = async (orderId: string) => {
    try {
      await api.cancelOrder(orderId, market)
      setOrders((prev) => prev.filter((o) => o.orderId !== orderId))
    } catch (err) {
      console.error('Cancel failed', err)
    }
  }

  if (loading && orders.length === 0) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (orders.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-gray-500 text-sm">
        No open orders
      </div>
    )
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs">
        <thead>
          <tr className="text-gray-500 border-b border-gray-800">
            <th className="text-left px-3 py-1.5 font-medium">Market</th>
            <th className="text-left px-3 py-1.5 font-medium">Side</th>
            <th className="text-right px-3 py-1.5 font-medium">Price</th>
            <th className="text-right px-3 py-1.5 font-medium">Qty</th>
            <th className="text-right px-3 py-1.5 font-medium">Filled</th>
            <th className="text-right px-3 py-1.5 font-medium">Action</th>
          </tr>
        </thead>
        <tbody>
          {orders.map((order) => (
            <tr key={order.orderId} className="border-b border-gray-800/50 hover:bg-white/5">
              <td className="px-3 py-1.5 text-white font-medium">{market}</td>
              <td className={`px-3 py-1.5 font-medium ${order.side === 'buy' ? 'text-green-400' : 'text-red-400'}`}>
                {order.side.charAt(0).toUpperCase() + order.side.slice(1)}
              </td>
              <td className="px-3 py-1.5 text-right text-white font-mono">
                {Number(order.price).toFixed(2)}
              </td>
              <td className="px-3 py-1.5 text-right text-white font-mono">
                {Number(order.quantity).toFixed(4)}
              </td>
              <td className="px-3 py-1.5 text-right text-gray-400 font-mono">
                {order.filled !== undefined ? Number(order.filled).toFixed(4) : '0.0000'}
              </td>
              <td className="px-3 py-1.5 text-right">
                <button
                  onClick={() => handleCancel(order.orderId)}
                  className="text-red-400 hover:text-red-300 transition-colors"
                >
                  Cancel
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function AccountTabs({ market }: AccountTabsProps) {
  const [activeTab, setActiveTab] = useState('Open Orders')

  return (
    <div className="h-48 min-h-[192px] border-t border-gray-800 bg-[#0a0a0a] flex flex-col flex-shrink-0">
      {/* Tab bar */}
      <div className="flex overflow-x-auto border-b border-gray-800 flex-shrink-0">
        {TABS.map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-3 py-2 text-xs font-medium whitespace-nowrap border-b-2 transition-colors flex-shrink-0 ${
              activeTab === tab
                ? 'text-white border-white'
                : 'text-gray-400 border-transparent hover:text-gray-200'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="flex-1 overflow-y-auto min-h-0">
        {activeTab === 'Open Orders' ? (
          <OpenOrdersTab market={market} />
        ) : (
          <div className="flex items-center justify-center h-full text-gray-500 text-sm">
            No data
          </div>
        )}
      </div>
    </div>
  )
}
