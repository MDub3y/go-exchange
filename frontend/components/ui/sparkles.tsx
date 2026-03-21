'use client'

import { useEffect, useRef, useCallback } from 'react'
import { cn } from '@/lib/utils'

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  opacity: number
  life: number
  maxLife: number
}

interface SparklesCoreProps {
  background?: string
  minSize?: number
  maxSize?: number
  speed?: number
  particleColor?: string
  className?: string
  particleDensity?: number
}

export function SparklesCore({
  background = 'transparent',
  minSize = 0.4,
  maxSize = 1,
  speed = 1,
  particleColor = '#7c3aed',
  className,
  particleDensity = 100,
}: SparklesCoreProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const particlesRef = useRef<Particle[]>([])
  const animationRef = useRef<number>(0)
  const containerRef = useRef<HTMLDivElement>(null)

  const createParticle = useCallback(
    (width: number, height: number): Particle => {
      const maxLife = 60 + Math.random() * 120
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * speed * 0.5,
        vy: -Math.random() * speed * 0.5 - 0.1,
        size: minSize + Math.random() * (maxSize - minSize),
        opacity: 0,
        life: 0,
        maxLife,
      }
    },
    [minSize, maxSize, speed]
  )

  useEffect(() => {
    const canvas = canvasRef.current
    const container = containerRef.current
    if (!canvas || !container) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const resizeObserver = new ResizeObserver(() => {
      canvas.width = container.offsetWidth
      canvas.height = container.offsetHeight
    })
    resizeObserver.observe(container)

    canvas.width = container.offsetWidth
    canvas.height = container.offsetHeight

    // Initialize particles
    const count = Math.floor((canvas.width * canvas.height) / (10000 / particleDensity))
    particlesRef.current = Array.from({ length: count }, () =>
      createParticle(canvas.width, canvas.height)
    )
    // Randomize initial life so they don't all appear at once
    particlesRef.current.forEach((p) => {
      p.life = Math.random() * p.maxLife
      p.opacity = Math.sin((p.life / p.maxLife) * Math.PI)
    })

    const animate = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height)

      particlesRef.current.forEach((p, i) => {
        p.life += 1
        p.x += p.vx
        p.y += p.vy
        p.opacity = Math.sin((p.life / p.maxLife) * Math.PI)

        if (p.life >= p.maxLife || p.x < 0 || p.x > canvas.width || p.y < 0) {
          particlesRef.current[i] = createParticle(canvas.width, canvas.height)
          return
        }

        ctx.save()
        ctx.globalAlpha = Math.max(0, Math.min(1, p.opacity)) * 0.8
        ctx.fillStyle = particleColor
        ctx.shadowBlur = p.size * 4
        ctx.shadowColor = particleColor
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      })

      animationRef.current = requestAnimationFrame(animate)
    }

    animate()

    return () => {
      resizeObserver.disconnect()
      cancelAnimationFrame(animationRef.current)
    }
  }, [particleDensity, particleColor, createParticle])

  return (
    <div
      ref={containerRef}
      className={cn('absolute inset-0 overflow-hidden', className)}
      style={{ background }}
    >
      <canvas ref={canvasRef} className="h-full w-full" />
    </div>
  )
}
