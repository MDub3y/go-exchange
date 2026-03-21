export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000'
export const WS_URL  = process.env.NEXT_PUBLIC_WS_URL  ?? 'ws://localhost:3001'
export const DEFAULT_MARKET  = process.env.NEXT_PUBLIC_DEFAULT_MARKET  ?? 'TATA_INR'
export const DEFAULT_USER_ID = process.env.NEXT_PUBLIC_DEFAULT_USER_ID ?? '1'
export const ORDERBOOK_LEVELS = 16
export const TRADE_HISTORY_SIZE = 50
export const INTERVALS = ['1m', '1h', '1w'] as const
export type Interval = typeof INTERVALS[number]
