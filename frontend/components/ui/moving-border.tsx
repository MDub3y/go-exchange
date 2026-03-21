'use client'

import React, { useRef } from 'react'
import { motion, useAnimationFrame, useMotionTemplate, useMotionValue, useTransform } from 'framer-motion'
import { cn } from '@/lib/utils'

interface MovingBorderButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode
  duration?: number
  className?: string
  containerClassName?: string
  borderClassName?: string
  as?: React.ElementType
}

export function MovingBorderButton({
  children,
  duration = 2000,
  className,
  containerClassName,
  borderClassName,
  as: Component = 'button',
  ...props
}: MovingBorderButtonProps) {
  const pathRef = useRef<SVGRectElement>(null)
  const progress = useMotionValue<number>(0)

  useAnimationFrame((time) => {
    const length = pathRef.current?.getTotalLength()
    if (length) {
      const pxPerMillisecond = length / duration
      progress.set((time * pxPerMillisecond) % length)
    }
  })

  const x = useTransform(progress, (val) => pathRef.current?.getPointAtLength(val).x ?? 0)
  const y = useTransform(progress, (val) => pathRef.current?.getPointAtLength(val).y ?? 0)

  const transform = useMotionTemplate`translateX(${x}px) translateY(${y}px) translateX(-50%) translateY(-50%)`

  return (
    <Component
      className={cn(
        'relative inline-flex h-10 w-full cursor-pointer items-center justify-center overflow-hidden rounded-lg border border-exchange-border bg-exchange-panel p-[1px] transition-colors focus:outline-none',
        containerClassName
      )}
      {...props}
    >
      <div className="absolute inset-0">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          preserveAspectRatio="none"
          className="absolute h-full w-full"
          width="100%"
          height="100%"
        >
          <rect
            fill="none"
            width="100%"
            height="100%"
            rx="8"
            ry="8"
            ref={pathRef}
          />
        </svg>
        <motion.div
          style={{ transform }}
          className={cn(
            'absolute h-20 w-20 opacity-80',
            'bg-[radial-gradient(circle,var(--color,#7c3aed)_0%,transparent_70%)]',
            borderClassName
          )}
        />
      </div>

      <div
        className={cn(
          'relative z-10 flex h-full w-full items-center justify-center rounded-[7px] px-4 py-2 text-sm font-semibold',
          className
        )}
      >
        {children}
      </div>
    </Component>
  )
}
