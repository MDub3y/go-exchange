'use client'

import { useRef, useState, useCallback } from 'react'
import { motion } from 'framer-motion'
import { cn } from '@/lib/utils'

interface SpotlightProps {
  className?: string
  fill?: string
}

export function Spotlight({ className, fill = 'white' }: SpotlightProps) {
  const divRef = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState({ x: 0, y: 0 })
  const [opacity, setOpacity] = useState(0)

  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (!divRef.current) return
    const rect = divRef.current.getBoundingClientRect()
    setPosition({ x: e.clientX - rect.left, y: e.clientY - rect.top })
    setOpacity(1)
  }, [])

  const handleMouseLeave = useCallback(() => {
    setOpacity(0)
  }, [])

  return (
    <div
      ref={divRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={cn('relative overflow-hidden', className)}
    >
      <motion.div
        className="pointer-events-none absolute inset-0 z-10"
        animate={{ opacity }}
        transition={{ duration: 0.2 }}
        style={{
          background: `radial-gradient(600px circle at ${position.x}px ${position.y}px, rgba(124,58,237,0.12), transparent 40%)`,
        }}
      />
    </div>
  )
}

interface SpotlightOverlayProps {
  className?: string
}

export function SpotlightOverlay({ className }: SpotlightOverlayProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState({ x: 0, y: 0 })
  const [visible, setVisible] = useState(false)

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!ref.current) return
    const rect = ref.current.getBoundingClientRect()
    setPos({ x: e.clientX - rect.left, y: e.clientY - rect.top })
  }, [])

  const onMouseEnter = useCallback(() => {
    setVisible(true)
    window.addEventListener('mousemove', handleMouseMove)
  }, [handleMouseMove])

  const onMouseLeave = useCallback(() => {
    setVisible(false)
    window.removeEventListener('mousemove', handleMouseMove)
  }, [handleMouseMove])

  return (
    <div
      ref={ref}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      className={cn('pointer-events-auto absolute inset-0 z-0', className)}
    >
      <motion.div
        className="pointer-events-none absolute inset-0"
        animate={{ opacity: visible ? 1 : 0 }}
        transition={{ duration: 0.3 }}
        style={{
          background: `radial-gradient(800px circle at ${pos.x}px ${pos.y}px, rgba(124,58,237,0.08), transparent 50%)`,
        }}
      />
    </div>
  )
}
