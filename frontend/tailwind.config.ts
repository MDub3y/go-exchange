import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './hooks/**/*.{js,ts,jsx,tsx,mdx}',
    './lib/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        'exchange-bg': '#0a0a0a',
        'exchange-surface': '#1f1f1f',
        'exchange-input': '#1f2937',
        'exchange-border': '#374151',
        'exchange-border-2': '#4b5563',
        'exchange-text': '#ffffff',
        'exchange-text-secondary': '#d1d5db',
        'exchange-text-tertiary': '#9ca3af',
        'exchange-green': '#10b981',
        'exchange-red': '#ef4444',
        'exchange-blue': '#3b82f6',
      },
      keyframes: {
        'fade-in': {
          from: { opacity: '0', transform: 'translateY(20px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'slide-in': {
          from: { opacity: '0', transform: 'translateX(-20px)' },
          to: { opacity: '1', transform: 'translateX(0)' },
        },
        'draw-line': {
          from: { strokeDasharray: '100', strokeDashoffset: '100' },
          to: { strokeDasharray: '100', strokeDashoffset: '0' },
        },
      },
      animation: {
        'fade-in': 'fade-in 0.4s ease-out forwards',
        'fade-in-delay': 'fade-in 0.4s ease-out 200ms forwards',
        'fade-in-delay-2': 'fade-in 0.4s ease-out 400ms forwards',
        'slide-in': 'slide-in 0.4s ease-out forwards',
        'draw-line': 'draw-line 1s ease-out forwards',
      },
    },
  },
  plugins: [],
}

export default config
