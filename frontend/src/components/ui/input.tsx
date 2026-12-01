import * as React from 'react'
import { cn } from '@/lib/utils'

export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn('field h-10', className)} {...props} />
}

export function Select({ className, children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cn('field h-10 appearance-none bg-[length:12px] bg-[right_0.75rem_center] bg-no-repeat pr-9', className)} style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12' fill='none' stroke='%238e8e93' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M3 4.5 6 7.5 9 4.5'/%3E%3C/svg%3E\")" }} {...props}>
      {children}
    </select>
  )
}

export function Textarea({ className, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn('field min-h-24 py-2.5 leading-relaxed', className)} {...props} />
}

/** Label + control + hint/error, stacked with consistent rhythm. */
export function Field({ label, hint, error, htmlFor, children, className }: { label?: React.ReactNode; hint?: React.ReactNode; error?: React.ReactNode; htmlFor?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('grid gap-1.5', className)}>
      {label ? <label htmlFor={htmlFor} className="type-subhead font-medium text-label">{label}</label> : null}
      {children}
      {error ? <p className="type-footnote text-danger">{error}</p> : hint ? <p className="type-footnote text-label-2">{hint}</p> : null}
    </div>
  )
}
