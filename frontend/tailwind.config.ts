import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './hooks/**/*.{js,ts,jsx,tsx,mdx}',
    './lib/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        'exchange-bg': '#0a0b0f',
        'exchange-panel': '#0e1015',
        'exchange-border': '#1a1d26',
        'exchange-card': '#141620',
        buy: '#00c074',
        'buy-dim': 'rgba(0,192,116,0.12)',
        sell: '#f03960',
        'sell-dim': 'rgba(240,57,96,0.12)',
        'text-primary': '#e2e8f0',
        'text-secondary': '#64748b',
        'text-muted': '#374151',
        accent: '#7c3aed',
      },
      fontFamily: {
        mono: ['var(--font-mono)', 'SF Mono', 'Fira Code', 'Fira Mono', 'Roboto Mono', 'monospace'],
      },
      keyframes: {
        beam: {
          '0%': { transform: 'translateX(-100%)' },
          '100%': { transform: 'translateX(100%)' },
        },
        sparkle: {
          '0%, 100%': { opacity: '0', transform: 'scale(0)' },
          '50%': { opacity: '1', transform: 'scale(1)' },
        },
        'flash-buy': {
          '0%, 100%': { background: 'transparent' },
          '50%': { background: 'rgba(0, 192, 116, 0.25)' },
        },
        'flash-sell': {
          '0%, 100%': { background: 'transparent' },
          '50%': { background: 'rgba(240, 57, 96, 0.25)' },
        },
        'ticker-up': {
          '0%': { color: '#e2e8f0' },
          '50%': { color: '#00c074' },
          '100%': { color: '#e2e8f0' },
        },
        'ticker-down': {
          '0%': { color: '#e2e8f0' },
          '50%': { color: '#f03960' },
          '100%': { color: '#e2e8f0' },
        },
        'border-beam': {
          '100%': { 'offset-distance': '100%' },
        },
      },
      animation: {
        beam: 'beam 2s linear infinite',
        sparkle: 'sparkle 1.5s ease-in-out infinite',
        'flash-buy': 'flash-buy 0.4s ease-in-out',
        'flash-sell': 'flash-sell 0.4s ease-in-out',
        'ticker-up': 'ticker-up 0.6s ease-in-out',
        'ticker-down': 'ticker-down 0.6s ease-in-out',
        'border-beam': 'border-beam 15s linear infinite',
      },
    },
  },
  plugins: [],
}

export default config
