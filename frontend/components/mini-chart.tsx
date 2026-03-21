'use client'

import { useRef, useEffect } from 'react'

interface MiniChartProps {
  data: number[]
  color?: string
}

export default function MiniChart({ data, color }: MiniChartProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || data.length === 0) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const width = canvas.width
    const height = canvas.height
    const padding = 2

    const min = Math.min(...data)
    const max = Math.max(...data)
    const range = max - min || 1

    const resolvedColor = color || (data[data.length - 1] >= data[0] ? '#10b981' : '#ef4444')

    ctx.clearRect(0, 0, width, height)

    ctx.beginPath()
    ctx.strokeStyle = resolvedColor
    ctx.lineWidth = 1.5
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'

    data.forEach((value, i) => {
      const x = padding + (i / (data.length - 1)) * (width - padding * 2)
      const y = height - padding - ((value - min) / range) * (height - padding * 2)
      if (i === 0) {
        ctx.moveTo(x, y)
      } else {
        ctx.lineTo(x, y)
      }
    })

    ctx.stroke()
  }, [data, color])

  return <canvas ref={canvasRef} width={80} height={30} className="block" />
}
