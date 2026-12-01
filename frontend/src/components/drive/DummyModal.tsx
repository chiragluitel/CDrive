import { type ReactNode, useEffect, useId, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'

const EXIT_MS = 220

/**
 * Modal sheet. Centered card on desktop, bottom sheet on phones.
 * Materializes in (scale + blur + fade), dims the page behind it,
 * closes on Escape or a tap on the scrim, and plays its exit in reverse.
 */
export function DummyModal({ open, title, description, children, onClose, className, icon }: { open: boolean; title: ReactNode; description?: ReactNode; children: ReactNode; onClose: () => void; className?: string; icon?: ReactNode }) {
  const [mounted, setMounted] = useState(open)
  const [closing, setClosing] = useState(false)
  const panelRef = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    if (open) {
      setMounted(true)
      setClosing(false)
      return
    }
    if (!mounted) return
    setClosing(true)
    const timer = window.setTimeout(() => {
      setMounted(false)
      setClosing(false)
    }, EXIT_MS)
    return () => window.clearTimeout(timer)
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open) return
    const previous = document.activeElement as HTMLElement | null
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    panelRef.current?.focus({ preventScroll: true })
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.stopPropagation()
        onCloseRef.current()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
      previous?.focus?.({ preventScroll: true })
    }
  }, [open])

  if (!mounted) return null

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-6">
      <div
        aria-hidden
        className={cn('absolute inset-0 bg-scrim transition-opacity duration-200', closing ? 'opacity-0' : 'animate-fade')}
        onClick={onClose}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cn(
          'relative flex max-h-[calc(100dvh-1.5rem)] w-full flex-col overflow-hidden rounded-t-[22px] bg-elevated shadow-float outline-none sm:max-h-[calc(100dvh-3rem)] sm:max-w-md sm:rounded-[20px]',
          closing
            ? 'translate-y-full opacity-100 transition-transform duration-200 ease-in sm:translate-y-0 sm:scale-[0.97] sm:opacity-0 sm:transition-[opacity,transform]'
            : 'max-sm:animate-sheet sm:animate-materialize',
          className,
        )}
      >
        <div className="mx-auto mt-2 h-1 w-9 shrink-0 rounded-full bg-fill-strong sm:hidden" aria-hidden />
        <div className="flex shrink-0 items-start gap-3 px-5 pb-1 pt-4 sm:px-6 sm:pt-5">
          {icon ? <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-tint text-accent [&_svg]:h-5 [&_svg]:w-5">{icon}</div> : null}
          <div className="min-w-0 flex-1 pt-0.5">
            <h2 id={titleId} className="type-title-3 text-label">{title}</h2>
            {description ? <p className="type-subhead mt-1 text-label-2">{description}</p> : null}
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="pressable -mr-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-fill text-label-2 hover:bg-fill-strong hover:text-label"
          >
            <X className="h-4 w-4" strokeWidth={2.4} />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5 pt-4 sm:px-6 sm:pb-6">{children}</div>
      </div>
    </div>
  )
}

/** Same component, clearer name for new call sites. */
export const Modal = DummyModal
