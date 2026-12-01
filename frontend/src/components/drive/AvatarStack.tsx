import { User } from 'lucide-react'

/** Neutral member glyphs (no third-party avatar images). */
export function AvatarStack({ count }: { count: number }) {
  const shown = Math.min(count, 3)
  return (
    <div className="flex -space-x-1.5" aria-label={`${count} member${count === 1 ? '' : 's'}`}>
      {Array.from({ length: shown }).map((_, index) => (
        <span key={index} className="flex h-5 w-5 items-center justify-center rounded-full bg-fill text-label-2 ring-2 ring-surface">
          <User className="h-3 w-3" />
        </span>
      ))}
      {count > shown ? <span className="type-caption flex h-5 min-w-5 items-center justify-center rounded-full bg-fill px-1 text-label-2 ring-2 ring-surface">+{count - shown}</span> : null}
    </div>
  )
}
