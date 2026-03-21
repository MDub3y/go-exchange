'use client'

import { usePathname } from 'next/navigation'
import Link from 'next/link'

const navLinks = [
  { label: 'Spot', href: '/spot' },
  { label: 'Futures', href: '#' },
  { label: 'Lend', href: '#' },
  { label: 'More', href: '#' },
]

export default function Navigation() {
  const pathname = usePathname()

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 h-14 bg-[#0a0a0a] border-b border-gray-800 flex items-center px-4 gap-6">
      {/* Left: Logo + Nav Links */}
      <div className="flex items-center gap-6">
        <div className="flex items-center gap-2">
          <div className="bg-red-500 rounded w-6 h-6 flex items-center justify-center">
            <span className="text-white text-xs font-bold">B</span>
          </div>
          <span className="text-white font-semibold text-sm">Backpack</span>
        </div>
        <div className="flex items-center gap-4">
          {navLinks.map((link) => {
            const isActive = link.href !== '#' && pathname.startsWith(link.href)
            return (
              <Link
                key={link.label}
                href={link.href}
                className={`text-sm font-medium transition-colors ${
                  isActive ? 'text-white' : 'text-gray-400 hover:text-white'
                }`}
              >
                {link.label}
              </Link>
            )
          })}
        </div>
      </div>

      {/* Center: Search */}
      <div className="flex-1 flex justify-center">
        <div className="relative w-64">
          <svg
            className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
            />
          </svg>
          <input
            type="text"
            placeholder="Search"
            className="w-full bg-[#1f1f1f] border border-gray-700 rounded-lg pl-9 pr-8 py-1.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-gray-500"
          />
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-gray-500 bg-[#374151] px-1 rounded">
            /
          </span>
        </div>
      </div>

      {/* Right: Auth Buttons */}
      <div className="flex items-center gap-2">
        <button className="text-sm font-medium px-4 py-1.5 rounded bg-green-500 hover:bg-green-600 text-white transition-colors">
          Sign up
        </button>
        <button className="text-sm font-medium px-4 py-1.5 rounded bg-blue-600 hover:bg-blue-700 text-white transition-colors">
          Sign in
        </button>
      </div>
    </nav>
  )
}
