import * as React from 'react'
import { cn } from '@/lib/utils'

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('rounded-2xl bg-surface shadow-card', className)} {...props} />
}

/** Section title row used at the top of a Card. */
export function CardHeader({ title, description, icon, actions, className }: { title: React.ReactNode; description?: React.ReactNode; icon?: React.ReactNode; actions?: React.ReactNode; className?: string }) {
  return (
    <div className={cn('flex items-start justify-between gap-4', className)}>
      <div className="flex min-w-0 items-start gap-3">
        {icon ? <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-accent-tint text-accent [&_svg]:h-[18px] [&_svg]:w-[18px]">{icon}</div> : null}
        <div className="min-w-0">
          <h2 className="type-headline text-label">{title}</h2>
          {description ? <p className="type-subhead mt-0.5 text-label-2">{description}</p> : null}
        </div>
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
    </div>
  )
}
