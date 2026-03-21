'use client'

import { useState, useEffect } from 'react'

const slides = [
  {
    title: 'Trade Spot & Futures',
    description: 'Access deep liquidity across hundreds of trading pairs with professional-grade tools.',
  },
  {
    title: 'Zero Trading Fees This Weekend',
    description: 'Trade any spot pair with zero maker and taker fees all weekend long.',
  },
  {
    title: 'Earn Yield on Your Assets',
    description: 'Lend your idle crypto and earn competitive APY with no lock-up periods.',
  },
  {
    title: 'Institutional Grade Security',
    description: 'Your assets are protected by multi-party computation and cold storage.',
  },
  {
    title: 'Lightning Fast Execution',
    description: 'Sub-millisecond order matching engine built for professional traders.',
  },
]

export default function HeroSection() {
  const [current, setCurrent] = useState(0)

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrent((prev) => (prev + 1) % slides.length)
    }, 4000)
    return () => clearInterval(interval)
  }, [])

  const slide = slides[current]

  return (
    <section className="relative h-80 bg-gradient-to-br from-red-900/20 to-orange-900/20 overflow-hidden flex items-center mt-14">
      <div className="absolute inset-0 bg-[#0a0a0a]/60" />

      {/* Background decorative elements */}
      <div className="absolute top-0 right-0 w-96 h-96 bg-red-500/5 rounded-full blur-3xl" />
      <div className="absolute bottom-0 left-1/4 w-64 h-64 bg-orange-500/5 rounded-full blur-3xl" />

      <div className="relative container mx-auto px-4 flex flex-col gap-4">
        <div key={current} className="animate-fade-in">
          <h1 className="text-4xl font-bold text-white mb-2">{slide.title}</h1>
          <p className="text-gray-300 text-lg max-w-xl">{slide.description}</p>
        </div>
        <div className="animate-fade-in-delay">
          <button className="bg-red-500 hover:bg-red-600 text-white font-medium px-6 py-2.5 rounded-lg transition-colors">
            Get Started
          </button>
        </div>
      </div>

      {/* Navigation arrows */}
      <button
        onClick={() => setCurrent((prev) => (prev - 1 + slides.length) % slides.length)}
        className="absolute left-4 top-1/2 -translate-y-1/2 w-8 h-8 bg-white/10 hover:bg-white/20 rounded-full flex items-center justify-center text-white transition-colors"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
        </svg>
      </button>
      <button
        onClick={() => setCurrent((prev) => (prev + 1) % slides.length)}
        className="absolute right-4 top-1/2 -translate-y-1/2 w-8 h-8 bg-white/10 hover:bg-white/20 rounded-full flex items-center justify-center text-white transition-colors"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
        </svg>
      </button>

      {/* Dot indicators */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-2">
        {slides.map((_, i) => (
          <button
            key={i}
            onClick={() => setCurrent(i)}
            className={`w-2 h-2 rounded-full transition-colors ${
              i === current ? 'bg-white' : 'bg-white/30'
            }`}
          />
        ))}
      </div>
    </section>
  )
}
