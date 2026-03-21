export interface OrderLevel {
  price: string
  qty: string
  cumTotal: number
}

export interface OrderBook {
  bids: OrderLevel[]
  asks: OrderLevel[]
  midPrice: number
  spread: number
  spreadPct: number
}

export interface Trade {
  id: number
  price: string
  qty: string
  isBuyerMaker: boolean
  timestamp: number
}

export interface Kline {
  time: number
  open: number
  high: number
  low: number
  close: number
  volume: number
}

export interface Order {
  orderId: string
  price: string
  quantity: string
  side: 'buy' | 'sell'
  userId: string
  filled?: number
}

export interface CreateOrderPayload {
  market: string
  price: string
  quantity: string
  side: 'buy' | 'sell'
  userId: string
}

export type WSDepthData = {
  e: 'depth'
  b?: [string, string][]
  a?: [string, string][]
}

export type WSTradeData = {
  e: 'trade'
  t: number
  m: boolean
  p: string
  q: string
  s: string
}

export type WSMessage = {
  stream: string
  data: WSDepthData | WSTradeData
}
