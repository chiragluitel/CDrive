import * as React from 'react'
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react'
import { cn } from '@/lib/utils'

type Tone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger'

const toneText: Record<Tone, string> = {
  neutral: 'text-label-2',
  accent: 'text-accent',
  success: 'text-success',
  warning: 'text-warning',
  danger: 'text-danger',
}
const toneBg: Record<Tone, string> = {
  neutral: 'bg-fill-2',
  accent: 'bg-accent-tint',
  success: 'bg-success-tint',
  warning: 'bg-warning-tint',
  danger: 'bg-danger-tint',
}
const toneBar: Record<Tone, string> = {
  neutral: 'bg-label-3',
  accent: 'bg-accent',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
}

/** Small status pill. */
export function Badge({ tone = 'neutral', className, children }: { tone?: Tone; className?: string; children: React.ReactNode }) {
  return <span className={cn('inline-flex h-5 items-center gap-1 rounded-full px-2 text-[0.6875rem] font-semibold tracking-[0.01em]', toneBg[tone], toneText[tone], className)}>{children}</span>
}

/** Inline status message: info, completion, warning or error. */
export function Banner({ tone = 'accent', title, children, onDismiss, className }: { tone?: Exclude<Tone, 'neutral'>; title?: React.ReactNode; children?: React.ReactNode; onDismiss?: () => void; className?: string }) {
  const Icon = tone === 'success' ? CheckCircle2 : tone === 'danger' ? XCircle : tone === 'warning' ? AlertTriangle : Info
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={cn('animate-rise flex items-start gap-2.5 rounded-xl px-3.5 py-3', toneBg[tone], className)}>
      <Icon className={cn('mt-px h-[18px] w-[18px] shrink-0', toneText[tone])} />
      <div className="type-callout min-w-0 flex-1 text-label">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children ? <div className={cn(title && 'mt-0.5 text-label-2')}>{children}</div> : null}
      </div>
      {onDismiss ? (
        <button type="button" onClick={onDismiss} aria-label="Dismiss" className="pressable -m-1 rounded-md p-1 text-label-3 hover:bg-fill-2 hover:text-label">
          <X className="h-4 w-4" />
        </button>
      ) : null}
    </div>
  )
}

/** Thin capsule progress bar. */
export function ProgressBar({ value, tone = 'accent', className, label }: { value: number; tone?: Tone; className?: string; label?: string }) {
  const clamped = Math.max(0, Math.min(100, value))
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(clamped)} className={cn('h-1.5 w-full overflow-hidden rounded-full bg-fill', className)}>
      <div className={cn('h-full rounded-full transition-[width] duration-500 ease-apple', toneBar[tone])} style={{ width: `${clamped}%` }} />
    </div>
  )
}

/** Placeholder block shown while content loads. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn('animate-shimmer rounded-lg bg-fill', className)} />
}

/** Friendly empty state: what's here, and what to do next. */
export function EmptyState({ icon, title, description, action, className }: { icon?: React.ReactNode; title: React.ReactNode; description?: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn('animate-rise flex flex-col items-center justify-center px-6 py-16 text-center', className)}>
      {icon ? <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-fill-2 text-label-3 [&_svg]:h-7 [&_svg]:w-7">{icon}</div> : null}
      <p className="type-title-3 text-label">{title}</p>
      {description ? <p className="type-callout mt-1.5 max-w-sm text-label-2">{description}</p> : null}
      {action ? <div className="mt-5 flex flex-wrap items-center justify-center gap-2">{action}</div> : null}
    </div>
  )
}

/** iOS-style segmented control with a sliding thumb. */
export function SegmentedControl<T extends string>({ options, value, onChange, className, size = 'default', 'aria-label': ariaLabel }: { options: { value: T; label?: React.ReactNode; icon?: React.ReactNode; title?: string }[]; value: T; onChange: (value: T) => void; className?: string; size?: 'default' | 'sm'; 'aria-label'?: string }) {
  const index = Math.max(0, options.findIndex((option) => option.value === value))
  return (
    <div role="radiogroup" aria-label={ariaLabel} className={cn('relative inline-grid rounded-[9px] bg-fill p-0.5', className)} style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      <span
        aria-hidden
        className="absolute inset-y-0.5 left-0.5 rounded-[7px] bg-surface shadow-[0_1px_3px_rgba(0,0,0,0.12),0_0_0_0.5px_rgba(0,0,0,0.04)] transition-transform duration-300 ease-apple dark:bg-fill-strong"
        style={{ width: `calc((100% - 4px) / ${options.length})`, transform: `translateX(${index * 100}%)` }}
      />
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={option.value === value}
          title={option.title}
          onClick={() => onChange(option.value)}
          className={cn(
            'relative z-10 inline-flex items-center justify-center gap-1.5 rounded-[7px] font-medium transition-colors duration-200 [&_svg]:h-4 [&_svg]:w-4',
            size === 'sm' ? 'h-7 px-2.5 text-[0.75rem]' : 'h-8 px-3.5 text-[0.8125rem]',
            option.value === value ? 'text-label' : 'text-label-2 hover:text-label',
          )}
        >
          {option.icon}
          {option.label}
        </button>
      ))}
    </div>
  )
}
