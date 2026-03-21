'use client'

import { useEffect, useRef, useState } from 'react'
import { motion, useSpring, useTransform } from 'framer-motion'
import { cn } from '@/lib/utils'

interface NumberTickerProps {
  value: number
  decimals?: number
  className?: string
}

export function NumberTicker({ value, decimals = 2, className }: NumberTickerProps) {
  const prevRef = useRef<number>(value)
  const [flash, setFlash] = useState<'up' | 'down' | null>(null)

  const spring = useSpring(value, { stiffness: 200, damping: 30 })
  const display = useTransform(spring, (v) =>
    v.toLocaleString('en-IN', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    })
  )

  useEffect(() => {
    const prev = prevRef.current
    if (value !== prev) {
      setFlash(value > prev ? 'up' : 'down')
      prevRef.current = value
      spring.set(value)
      const t = setTimeout(() => setFlash(null), 600)
      return () => clearTimeout(t)
    }
  }, [value, spring])

  return (
    <motion.span
      className={cn(
        'tabular-nums transition-colors duration-300',
        flash === 'up' && 'animate-[ticker-up_0.6s_ease-in-out]',
        flash === 'down' && 'animate-[ticker-down_0.6s_ease-in-out]',
        className
      )}
    >
      {display}
    </motion.span>
  )
}
