import { type MouseEvent, type ReactNode, useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Card } from '@/components/ui/card'
import { Banner, Skeleton } from '@/components/ui/feedback'
import { FileContextMenu } from '@/components/drive/FileContextMenu'
import { FileTable } from '@/components/drive/FileTable'
import type { FileItem } from '@/data/drive-data'
import { apiFetch } from '@/lib/api'
import { type BackendFile, downloadFileById, mapFile } from '@/lib/files'
import { toast } from '@/lib/toast'

/** Loads a filtered file list from GET /files?<query>. */
export function useFileCollection(query: string) {
  const [files, setFiles] = useState<FileItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const reload = useCallback(async () => {
    try {
      const data = await apiFetch<{ files: BackendFile[] }>(`/files?${query}`)
      setFiles(data.files.map(mapFile))
      setError('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Couldn’t load files.')
    } finally {
      setLoading(false)
    }
  }, [query])

  useEffect(() => {
    reload()
    window.addEventListener('chiragdrive:upload-completed', reload)
    return () => window.removeEventListener('chiragdrive:upload-completed', reload)
  }, [reload])

  return { files, loading, error, reload }
}

/** Common actions, wrapped with toasts and a list refresh. */
export function useFileActions(reload: () => Promise<void>) {
  const navigate = useNavigate()

  async function run(action: () => Promise<unknown>, success: string, failure: string, description?: string) {
    try {
      await action()
      toast(success, { description })
      await reload()
    } catch (err) {
      toast(failure, { tone: 'error', description: err instanceof Error ? err.message : undefined })
    }
  }

  return {
    download: (file: FileItem) => file.id && downloadFileById(file.id, file.name).catch(() => toast('Download failed', { tone: 'error', description: file.name })),
    showInFolder: (file: FileItem) => navigate(file.folderId ? `/all-files?folderId=${file.folderId}` : '/all-files'),
    run,
  }
}

export type FileMenuActions = Partial<Pick<Parameters<typeof FileContextMenu>[0], 'onDownload' | 'onShowInFolder' | 'onToggleStar' | 'onArchive' | 'onUnarchive' | 'onDelete'>>

/** File table with loading skeleton, empty state, selection and a context menu. */
export function FileCollection({ files, loading, error, mode, empty, menuActions, selectionActions }: {
  files: FileItem[]
  loading: boolean
  error?: string
  mode: 'recent' | 'starred' | 'archived'
  empty: ReactNode
  /** Builds the context-menu handlers for one file. */
  menuActions: (file: FileItem) => FileMenuActions
  /** Toolbar shown when one or more files are selected. */
  selectionActions?: (selected: FileItem[], clear: () => void) => ReactNode
}) {
  const [menu, setMenu] = useState<{ x: number; y: number; file: FileItem | null }>({ x: 0, y: 0, file: null })
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())

  // Drop selections for files that have left the list.
  useEffect(() => {
    setSelectedIds((current) => new Set([...current].filter((id) => files.some((file) => file.id === id))))
  }, [files])

  function openMenu(event: MouseEvent<HTMLElement>, file: FileItem) {
    event.preventDefault()
    event.stopPropagation()
    setMenu({ x: event.clientX, y: event.clientY, file })
  }

  function closeMenu() {
    setMenu({ x: 0, y: 0, file: null })
  }

  function toggleFile(file: FileItem) {
    if (!file.id) return
    setSelectedIds((current) => {
      const next = new Set(current)
      if (next.has(file.id!)) next.delete(file.id!)
      else next.add(file.id!)
      return next
    })
  }

  const allSelected = files.length > 0 && files.every((file) => file.id && selectedIds.has(file.id))
  const selected = files.filter((file) => file.id && selectedIds.has(file.id))
  const clear = () => setSelectedIds(new Set())

  if (loading) {
    return (
      <Card className="divide-y divide-separator overflow-hidden">
        {Array.from({ length: 5 }, (_, index) => (
          <div key={index} className="flex items-center gap-3 px-4 py-3">
            <Skeleton className="h-8 w-8 rounded-lg" />
            <Skeleton className="h-3.5 w-1/3" />
            <Skeleton className="ml-auto h-3 w-20" />
          </div>
        ))}
      </Card>
    )
  }

  // Wrap each handler so the menu closes before the action runs.
  const handlers = menu.file ? menuActions(menu.file) : {}
  const wrapped = Object.fromEntries(Object.entries(handlers).map(([key, handler]) => [key, () => { closeMenu(); handler?.() }])) as FileMenuActions

  return (
    <div className="grid gap-3">
      {error ? <Banner tone="danger">{error}</Banner> : null}
      {files.length === 0 ? (
        <Card>{empty}</Card>
      ) : (
        <>
          {selectionActions && selected.length > 0 ? (
            <div className="animate-rise flex flex-wrap items-center gap-2 rounded-xl bg-accent-tint px-3 py-2">
              <span className="type-subhead mr-auto font-medium text-label">{selected.length} selected</span>
              {selectionActions(selected, clear)}
            </div>
          ) : null}
          <FileTable
            files={files}
            mode={mode}
            selectedFileIds={selectedIds}
            allSelected={allSelected}
            onToggleFile={toggleFile}
            onToggleAll={() => setSelectedIds(allSelected ? new Set() : new Set(files.map((file) => file.id!).filter(Boolean)))}
            onFileContextMenu={openMenu}
          />
        </>
      )}
      <FileContextMenu x={menu.x} y={menu.y} file={menu.file} onClose={closeMenu} {...wrapped} />
    </div>
  )
}
