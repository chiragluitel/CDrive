import { cn } from '@/lib/utils'

/** Apple-style activity indicator: twelve fading spokes. Inherits currentColor. */
export function Spinner({ className, label = 'Loading' }: { className?: string; label?: string }) {
  return (
    <svg viewBox="0 0 24 24" role="status" aria-label={label} className={cn('h-4 w-4 shrink-0 animate-[spin_0.9s_steps(12)_infinite]', className)}>
      {Array.from({ length: 12 }, (_, index) => (
        <rect
          key={index}
          x="11"
          y="2"
          width="2"
          height="6"
          rx="1"
          fill="currentColor"
          opacity={0.15 + (index / 12) * 0.85}
          transform={`rotate(${index * 30} 12 12)`}
        />
      ))}
    </svg>
  )
}
