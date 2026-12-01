import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'
import { FileIcon, fileKindLabel } from '@/components/drive/FileIcon'
import { formatBytes, formatDate } from '@/lib/api'
import type { FileItem } from '@/data/drive-data'
import { cn } from '@/lib/utils'

function DetailRow({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-4 px-4 py-3">
      <dt className="type-subhead shrink-0 text-label-2">{label}</dt>
      <dd className={cn('type-subhead min-w-0 break-words text-right text-label', mono && 'font-mono text-[0.75rem]')}>{value}</dd>
    </div>
  )
}

/** Get Info panel: slides in from the right edge and leaves the same way. */
export function FileDetailsDrawer({ open, file, onClose }: { open: boolean; file: FileItem | null; onClose: () => void }) {
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    if (!open) return
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onCloseRef.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <>
      <div
        aria-hidden
        className={cn('fixed inset-0 z-40 bg-scrim transition-opacity duration-300', open ? 'opacity-100' : 'pointer-events-none opacity-0')}
        onClick={onClose}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="File info"
        aria-hidden={!open}
        className={cn(
          'fixed inset-y-0 right-0 z-50 flex w-full max-w-sm flex-col bg-elevated shadow-float transition-transform duration-[380ms] ease-apple sm:inset-y-3 sm:right-3 sm:rounded-[20px]',
          open ? 'translate-x-0' : 'translate-x-[calc(100%+1rem)]',
        )}
      >
        <div className="flex items-center justify-between px-5 pt-4">
          <p className="type-headline text-label">Info</p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close file info"
            className="pressable flex h-7 w-7 items-center justify-center rounded-full bg-fill text-label-2 hover:bg-fill-strong hover:text-label"
          >
            <X className="h-4 w-4" strokeWidth={2.4} />
          </button>
        </div>

        {file ? (
          <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-6">
            <div className="flex flex-col items-center px-4 pb-6 pt-6 text-center">
              <FileIcon kind={file.kind} className="h-20 w-20 rounded-[22px] p-5" />
              <p className="type-title-3 mt-4 break-words text-label">{file.name}</p>
              <p className="type-subhead mt-1 text-label-2">{fileKindLabel[file.kind] ?? 'File'} · {file.sizeBytes ? formatBytes(file.sizeBytes) : file.size}</p>
            </div>

            <p className="type-eyebrow mb-1.5 px-4 text-label-3">Information</p>
            <dl className="divide-y divide-separator overflow-hidden rounded-xl bg-fill-2">
              <DetailRow label="Name" value={file.name} />
              <DetailRow label="Size" value={file.sizeBytes ? formatBytes(file.sizeBytes) : file.size} />
              <DetailRow label="Uploaded" value={file.createdAt ? formatDate(file.createdAt) : file.date} />
              <DetailRow label="Folder" value={file.folderName ?? 'No folder'} />
            </dl>

            <p className="type-eyebrow mb-1.5 mt-5 px-4 text-label-3">Storage</p>
            <dl className="divide-y divide-separator overflow-hidden rounded-xl bg-fill-2">
              <DetailRow label="Account" value={file.accountEmail ?? file.access} />
              <DetailRow label="Provider" value={file.accountProvider ?? 'google_drive'} />
              <DetailRow label="Type" value={file.mimeType ?? 'Unknown'} mono />
            </dl>
          </div>
        ) : (
          <p className="type-subhead px-5 py-6 text-label-2">No file selected</p>
        )}
      </aside>
    </>
  )
}
