import { useId } from 'react'
import { cn } from '@/lib/utils'

/** ChiragDrive mark: three stacked storage layers on an accent squircle. Size it with h-/w- classes. */
export function BrandLogo({ className }: { className?: string }) {
  const id = useId()
  return (
    <svg viewBox="0 0 40 40" role="img" aria-label="ChiragDrive" className={cn('h-8 w-8 shrink-0 drop-shadow-[0_1px_1px_rgba(0,0,0,0.12)]', className)}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a9bff" />
          <stop offset="1" stopColor="#0066e0" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="10" fill={`url(#${id})`} />
      <rect x="10" y="10.5" width="20" height="5.5" rx="2.75" fill="#fff" />
      <rect x="10" y="17.25" width="20" height="5.5" rx="2.75" fill="#fff" opacity="0.78" />
      <rect x="10" y="24" width="20" height="5.5" rx="2.75" fill="#fff" opacity="0.52" />
    </svg>
  )
}

export function BrandWordmark({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <BrandLogo className="h-7 w-7" />
      <span className="text-[1.0625rem] font-semibold tracking-[-0.018em] text-label">ChiragDrive</span>
    </span>
  )
}
