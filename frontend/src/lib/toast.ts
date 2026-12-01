export type ToastTone = 'success' | 'error' | 'info'

export type ToastMessage = {
  id: number
  title: string
  description?: string
  tone: ToastTone
}

const TOAST_EVENT = 'chiragdrive:toast'
let nextId = 1

/** Show a short, non-blocking confirmation. Rendered by <Toaster /> at the app root. */
export function toast(title: string, options: { description?: string; tone?: ToastTone } = {}) {
  const detail: ToastMessage = { id: nextId++, title, description: options.description, tone: options.tone ?? 'success' }
  window.dispatchEvent(new CustomEvent<ToastMessage>(TOAST_EVENT, { detail }))
}

export function onToast(handler: (message: ToastMessage) => void) {
  const listener = (event: Event) => handler((event as CustomEvent<ToastMessage>).detail)
  window.addEventListener(TOAST_EVENT, listener)
  return () => window.removeEventListener(TOAST_EVENT, listener)
}
