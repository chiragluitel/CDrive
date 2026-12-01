import { useEffect, useState } from 'react'
import { CheckCircle2, Info, XCircle } from 'lucide-react'
import { onToast, type ToastMessage } from '@/lib/toast'
import { cn } from '@/lib/utils'

type Live = ToastMessage & { leaving?: boolean }

export function Toaster() {
  const [toasts, setToasts] = useState<Live[]>([])

  useEffect(() => onToast((message) => {
    setToasts((current) => [...current.slice(-2), message])
    window.setTimeout(() => setToasts((current) => current.map((t) => (t.id === message.id ? { ...t, leaving: true } : t))), 3200)
    window.setTimeout(() => setToasts((current) => current.filter((t) => t.id !== message.id)), 3500)
  }), [])

  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-3 z-[100] flex flex-col items-center gap-2 px-3 sm:top-5">
      {toasts.map((t) => {
        const Icon = t.tone === 'error' ? XCircle : t.tone === 'info' ? Info : CheckCircle2
        return (
          <div
            key={t.id}
            className={cn(
              'material-thick pointer-events-auto flex max-w-[min(26rem,calc(100vw-1.5rem))] items-center gap-2.5 rounded-full py-2 pl-3 pr-4 shadow-float transition-all duration-300 ease-apple',
              t.leaving ? '-translate-y-2 scale-95 opacity-0' : 'animate-popover',
            )}
          >
            <Icon className={cn('h-5 w-5 shrink-0', t.tone === 'error' ? 'text-danger' : t.tone === 'info' ? 'text-accent' : 'text-success')} />
            <div className="min-w-0">
              <p className="type-subhead truncate font-semibold text-label">{t.title}</p>
              {t.description ? <p className="type-footnote truncate text-label-2">{t.description}</p> : null}
            </div>
          </div>
        )
      })}
    </div>
  )
}
