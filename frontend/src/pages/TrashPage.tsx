import { useEffect, useState } from 'react'
import { AlertTriangle, File, FileText, Film, Image, RotateCcw, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Banner, EmptyState, Skeleton } from '@/components/ui/feedback'
import { DummyModal } from '@/components/drive/DummyModal'
import { PageHeader } from '@/components/drive/PageHeader'
import { apiFetch, formatBytes } from '@/lib/api'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'

type TrashFile = {
  id: string
  name: string
  mimeType: string
  sizeBytes: string
  provider: string
  deletedAt: string
  connectedAccount: {
    email: string
    provider: string
  }
}

function KindIcon({ mimeType }: { mimeType: string }) {
  const Icon = mimeType?.startsWith('image/') ? Image : mimeType?.startsWith('video/') ? Film : mimeType === 'application/pdf' || mimeType?.startsWith('text/') ? FileText : File
  return (
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-fill-2 text-label-2">
      <Icon className="h-[18px] w-[18px]" />
    </div>
  )
}

const deletedFormat = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' })

export function TrashPage() {
  const [files, setFiles] = useState<TrashFile[]>([])
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [message, setMessage] = useState('')
  const [messageType, setMessageType] = useState<'success' | 'error' | ''>('')
  const [pendingDeleteIds, setPendingDeleteIds] = useState<string[] | null>(null)

  async function loadTrash() {
    setLoading(true)
    try {
      const data = await apiFetch<{ files: TrashFile[] }>('/files/trash')
      setFiles(data.files)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Failed to load trash')
      setMessageType('error')
    } finally {
      setLoading(false)
      setLoaded(true)
    }
  }

  useEffect(() => {
    loadTrash().catch(() => undefined)
  }, [])

  function toggleSelect(id: string) {
    const next = new Set(selectedIds)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setSelectedIds(next)
  }

  function toggleSelectAll() {
    if (selectedIds.size === files.length) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(files.map((f) => f.id)))
    }
  }

  async function handleRestore(ids: string[]) {
    if (ids.length === 0) return
    setLoading(true)
    setMessage('')
    try {
      const result = await apiFetch<{ restoredIds: string[]; failed: unknown[] }>('/files/batch/restore', {
        method: 'POST',
        body: JSON.stringify({ fileIds: ids })
      })
      const restoredIds = new Set(result.restoredIds)
      setFiles((prev) => prev.filter((f) => !restoredIds.has(f.id)))
      setSelectedIds((prev) => {
        const next = new Set(prev)
        restoredIds.forEach((id) => next.delete(id))
        return next
      })
      setMessage(result.failed.length > 0
        ? `Restored ${restoredIds.size} file(s). ${result.failed.length} could not be restored.`
        : `Successfully restored ${restoredIds.size} file(s).`)
      setMessageType(result.failed.length > 0 ? 'error' : 'success')
      if (result.failed.length === 0) toast(restoredIds.size === 1 ? 'File restored' : `${restoredIds.size} files restored`, { description: 'Back in All Files.' })
      window.dispatchEvent(new Event('chiragdrive:storage-changed'))
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Failed to restore files')
      setMessageType('error')
    } finally {
      setLoading(false)
    }
  }

  /** Opens the confirmation sheet. The delete itself runs only after the user confirms. */
  function handlePermanentDelete(ids: string[]) {
    if (ids.length === 0) return
    setPendingDeleteIds(ids)
  }

  async function confirmPermanentDelete() {
    const ids = pendingDeleteIds ?? []
    if (ids.length === 0) return
    setLoading(true)
    setMessage('')
    try {
      await apiFetch('/files/batch/permanent', {
        method: 'DELETE',
        body: JSON.stringify({ fileIds: ids })
      })
      setFiles((prev) => prev.filter((f) => !ids.includes(f.id)))
      setSelectedIds((prev) => {
        const next = new Set(prev)
        ids.forEach((id) => next.delete(id))
        return next
      })
      setMessage(`Permanently deleted ${ids.length} file(s).`)
      setMessageType('success')
      toast(ids.length === 1 ? 'File deleted permanently' : `${ids.length} files deleted permanently`)
      window.dispatchEvent(new Event('chiragdrive:storage-changed'))
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Failed to permanently delete files')
      setMessageType('error')
    } finally {
      setLoading(false)
      setPendingDeleteIds(null)
    }
  }

  const allSelected = selectedIds.size === files.length && files.length > 0
  const totalBytes = files.reduce((sum, f) => sum + Number(f.sizeBytes || 0), 0)
  const pendingCount = pendingDeleteIds?.length ?? 0
  const pendingName = pendingCount === 1 ? files.find((f) => f.id === pendingDeleteIds?.[0])?.name : null

  return (
    <>
      <PageHeader
        title="Recycle Bin"
        description="Deleted files stay here until you remove them for good. Restore puts a file back where it was."
        actions={
          selectedIds.size > 0 ? (
            <>
              <Button variant="secondary" onClick={() => handleRestore(Array.from(selectedIds))} disabled={loading}>
                <RotateCcw className="h-4 w-4" /> Restore {selectedIds.size}
              </Button>
              <Button variant="danger" onClick={() => handlePermanentDelete(Array.from(selectedIds))} disabled={loading}>
                <Trash2 className="h-4 w-4" /> Delete {selectedIds.size}
              </Button>
            </>
          ) : null
        }
      />

      {message ? (
        <Banner tone={messageType === 'success' ? 'success' : 'danger'} className="mt-6" onDismiss={() => setMessage('')}>
          {message}
        </Banner>
      ) : null}

      <Card className="mt-8 overflow-hidden">
        {!loaded ? (
          <div className="divide-y divide-separator">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="flex items-center gap-3 px-4 py-3.5">
                <Skeleton className="h-4 w-4 rounded" />
                <Skeleton className="h-9 w-9 rounded-[10px]" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3.5 w-2/5" />
                  <Skeleton className="h-3 w-1/4" />
                </div>
              </div>
            ))}
          </div>
        ) : files.length === 0 ? (
          <EmptyState icon={<Trash2 />} title="Recycle Bin is empty" description="Files you delete from All Files land here, so you can change your mind later." />
        ) : (
          <>
            <div className="flex items-center gap-3 border-b border-separator bg-surface-2 px-4 py-2.5">
              <input type="checkbox" aria-label="Select all" checked={allSelected} onChange={toggleSelectAll} className="h-4 w-4" />
              <p className="type-footnote flex-1 tabular-nums text-label-2">
                {selectedIds.size > 0 ? `${selectedIds.size} of ${files.length} selected` : `${files.length} ${files.length === 1 ? 'item' : 'items'} · ${formatBytes(totalBytes)}`}
              </p>
              <span className="type-footnote hidden w-28 text-right text-label-3 md:block">Size</span>
              <span className="type-footnote hidden w-44 text-label-3 lg:block">Deleted</span>
              <span className="w-[7.5rem]" aria-hidden />
            </div>
            <ul className="divide-y divide-separator">
              {files.map((file) => {
                const selected = selectedIds.has(file.id)
                return (
                  <li key={file.id} className={cn('group flex items-center gap-3 px-4 py-2.5 transition-colors', selected ? 'bg-accent-tint' : 'hover:bg-fill-2')}>
                    <input type="checkbox" aria-label={`Select ${file.name}`} checked={selected} onChange={() => toggleSelect(file.id)} className="h-4 w-4 shrink-0" />
                    <KindIcon mimeType={file.mimeType} />
                    <div className="min-w-0 flex-1">
                      <p className="type-subhead truncate font-medium text-label" title={file.name}>{file.name}</p>
                      <p className="type-footnote truncate text-label-2">
                        {file.connectedAccount.email}
                        <span className="text-label-3"> · {file.provider === 's3' ? 'S3' : 'Google Drive'}</span>
                        <span className="md:hidden"> · {formatBytes(file.sizeBytes)}</span>
                        <span className="lg:hidden"> · {deletedFormat.format(new Date(file.deletedAt))}</span>
                      </p>
                    </div>
                    <span className="type-subhead hidden w-28 text-right tabular-nums text-label-2 md:block">{formatBytes(file.sizeBytes)}</span>
                    <span className="type-subhead hidden w-44 text-label-2 lg:block">{deletedFormat.format(new Date(file.deletedAt))}</span>
                    <div className="flex w-[7.5rem] shrink-0 items-center justify-end gap-1">
                      <Button variant="soft" size="sm" onClick={() => handleRestore([file.id])} disabled={loading} title="Restore">
                        <RotateCcw className="h-3.5 w-3.5" />Restore
                      </Button>
                      <Button variant="ghost" size="icon-sm" className="hover:bg-danger-tint hover:text-danger" onClick={() => handlePermanentDelete([file.id])} disabled={loading} title="Delete permanently" aria-label={`Delete ${file.name} permanently`}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </li>
                )
              })}
            </ul>
          </>
        )}
      </Card>

      <DummyModal
        open={pendingDeleteIds !== null}
        onClose={() => { if (!loading) setPendingDeleteIds(null) }}
        title={pendingCount === 1 ? 'Delete this file permanently?' : `Delete ${pendingCount} files permanently?`}
        description={pendingName ? <>“{pendingName}” will be removed from your storage. This can’t be undone.</> : 'They’ll be removed from your storage. This can’t be undone.'}
      >
        <div className="mb-5 flex items-start gap-2.5 rounded-xl bg-danger-tint px-3.5 py-3">
          <AlertTriangle className="mt-px h-[18px] w-[18px] shrink-0 text-danger" />
          <p className="type-callout text-label">Permanently deleted files can’t be recovered from the Recycle Bin.</p>
        </div>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={() => setPendingDeleteIds(null)} disabled={loading}>Cancel</Button>
          <Button variant="destructive" onClick={confirmPermanentDelete} loading={loading}>Delete Permanently</Button>
        </div>
      </DummyModal>
    </>
  )
}
