import { cn } from '@/lib/utils'

interface BorderBeamProps {
  size?: number
  duration?: number
  delay?: number
  colorFrom?: string
  colorTo?: string
  className?: string
}

export function BorderBeam({
  size = 200,
  duration = 15,
  delay = 0,
  colorFrom = '#7c3aed',
  colorTo = '#06b6d4',
  className,
}: BorderBeamProps) {
  return (
    <div
      style={
        {
          '--size': size,
          '--duration': duration,
          '--delay': `-${delay}s`,
          '--color-from': colorFrom,
          '--color-to': colorTo,
        } as React.CSSProperties
      }
      className={cn(
        'pointer-events-none absolute inset-0 rounded-[inherit] [border:calc(var(--size)*0.5px)_solid_transparent]',
        '[background:linear-gradient(#0e1015,#0e1015)_padding-box,linear-gradient(to_bottom,transparent,transparent)_border-box]',
        '[background-clip:padding-box,border-box]',
        'after:absolute after:aspect-square after:w-[calc(var(--size)*1px)] after:[animation:border-beam_var(--duration)s_var(--delay)_linear_infinite]',
        'after:[background:linear-gradient(to_left,var(--color-from),var(--color-to),transparent)]',
        'after:[offset-anchor:90%_50%] after:[offset-path:rect(0_auto_auto_0_round_200px)]',
        className
      )}
    />
  )
}
