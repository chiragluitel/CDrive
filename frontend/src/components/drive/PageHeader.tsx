import type { ReactNode } from 'react'

/** Large-title page header. Title + one-line purpose on the left, page actions on the right. */
export function PageHeader({ title, description, actions, eyebrow }: { title: ReactNode; description?: ReactNode; actions?: ReactNode; eyebrow?: ReactNode }) {
  return (
    <div className="animate-rise flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow ? <div className="type-eyebrow mb-1.5 text-label-3">{eyebrow}</div> : null}
        <h1 className="type-large-title text-label">{title}</h1>
        {description ? <p className="type-body mt-1.5 max-w-2xl text-label-2">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2 sm:shrink-0 sm:flex-nowrap sm:justify-end">{actions}</div> : null}
    </div>
  )
}
