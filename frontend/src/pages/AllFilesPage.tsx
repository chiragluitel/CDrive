import { Fragment, useEffect, useRef, useState, type DragEvent, type FormEvent, type MouseEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Check, ChevronRight, ClipboardPaste, CloudUpload, Copy, Download, FileQuestion, FolderInput, FolderPlus, FolderSearch, Globe, LayoutGrid, Link2, List, RefreshCw, SearchX, Trash2, Upload, UserPlus, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Banner, EmptyState, SegmentedControl, Skeleton } from '@/components/ui/feedback'
import { Field, Input, Select } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { DummyModal } from '@/components/drive/DummyModal'
import { EmptyAreaContextMenu } from '@/components/drive/EmptyAreaContextMenu'
import { FileContextMenu } from '@/components/drive/FileContextMenu'
import { FileDetailsDrawer } from '@/components/drive/FileDetailsDrawer'
import { FileGrid } from '@/components/drive/FileGrid'
import { FileIcon, fileKindLabel } from '@/components/drive/FileIcon'
import { FileTable } from '@/components/drive/FileTable'
import { FolderContextMenu } from '@/components/drive/FolderContextMenu'
import { FolderGrid, type FolderSizeScale } from '@/components/drive/FolderGrid'
import { defaultFolderColor, defaultFolderIconUrl, FolderIconGlyph, FolderVisual, folderColorOptions, folderIconOptions, normalizeFolderColor } from '@/components/drive/FolderVisual'
import { PageHeader } from '@/components/drive/PageHeader'
import { API_URL, BASE_PATH, apiFetch, formatBytes, formatDate } from '@/lib/api'
import { getAccessToken } from '@/lib/auth'
import { createPlyr, ensurePlyr } from '@/lib/plyr'
import { type BackendFile, mapFile, mimeToKind, updateFileFlags } from '@/lib/files'
import { getPreviewKind, officeViewerUrl } from '@/lib/preview'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import type { FileItem, FolderItem } from '@/data/drive-data'
import { useUpload } from '@/context/UploadContext'
import { useDriveLayoutActions } from '@/layouts/DriveLayout'

type BackendFolder = { id: string; name: string; color: string; iconUrl?: string | null; parentId?: string | null; providerFolderId?: string | null; updatedAt: string }
type ConnectedAccount = { id: string; provider: string; email: string; displayName?: string | null; status: string }

const sizeOptions: { value: FolderSizeScale; label: string; title: string }[] = [
  { value: 'xs', label: 'XS', title: 'Extra small icons' },
  { value: 'sm', label: 'S', title: 'Small icons' },
  { value: 'md', label: 'M', title: 'Medium icons' },
  { value: 'lg', label: 'L', title: 'Large icons' },
]

type FileViewMode = 'list' | 'grid'

const fileViewStorageKey = 'chiragdrive:all-files-view-mode'

function getStoredFileViewMode(): FileViewMode {
  const stored = localStorage.getItem(fileViewStorageKey)
  return stored === 'grid' || stored === 'list' ? stored : 'list'
}

function mapFolder(folder: BackendFolder): FolderItem {
  return { id: folder.id, name: folder.name, color: folder.color, iconUrl: folder.iconUrl, parentId: folder.parentId, providerFolderId: folder.providerFolderId, updated: `Updated ${formatDate(folder.updatedAt)}` }
}

/** Tracks a running async action so its button can show a spinner. Errors surface as a toast. */
function usePending() {
  const [pending, setPending] = useState(false)
  async function run(action: () => Promise<unknown>, errorTitle = 'Something went wrong') {
    setPending(true)
    try {
      await action()
    } catch (error) {
      toast(errorTitle, { tone: 'error', description: error instanceof Error ? error.message : undefined })
    } finally {
      setPending(false)
    }
  }
  return [pending, run] as const
}

/** Selects the name without its extension, like Finder's rename. */
function selectBaseName(event: React.FocusEvent<HTMLInputElement>) {
  const value = event.target.value
  const dot = value.lastIndexOf('.')
  event.target.setSelectionRange(0, dot > 0 ? dot : value.length)
}

function FolderAppearanceFields({ name, color, iconUrl, onColorChange, onIconChange }: { name?: string; color: string; iconUrl: string; onColorChange: (color: string) => void; onIconChange: (iconUrl: string) => void }) {
  const normalizedColor = normalizeFolderColor(color)
  const isCustom = !folderColorOptions.includes(normalizedColor)
  return (
    <div className="grid gap-5">
      <div className="flex items-center gap-4 rounded-2xl bg-fill-2 px-4 py-3.5">
        <FolderVisual folder={{ color: normalizedColor, iconUrl }} className="h-12 w-12" />
        <div className="min-w-0">
          <p className="type-headline truncate text-label">{name?.trim() || 'Untitled Folder'}</p>
          <p className="type-footnote text-label-2">Preview</p>
        </div>
      </div>

      <div className="grid gap-2">
        <p className="type-subhead font-medium text-label">Color</p>
        <div className="flex flex-wrap items-center gap-2.5">
          {folderColorOptions.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => onColorChange(option)}
              className={cn('pressable h-7 w-7 rounded-full ring-offset-2 ring-offset-elevated', normalizedColor === option ? 'ring-2 ring-accent' : 'shadow-hairline')}
              style={{ backgroundColor: option }}
              aria-label={`Use ${option} folder color`}
              aria-pressed={normalizedColor === option}
            />
          ))}
          <label className={cn('pressable relative h-7 w-7 cursor-pointer overflow-hidden rounded-full ring-offset-2 ring-offset-elevated', isCustom ? 'ring-2 ring-accent' : 'shadow-hairline')} title="Custom color" style={{ background: isCustom ? normalizedColor : 'conic-gradient(#ff3b30, #ff9500, #ffcc00, #34c759, #5ac8fa, #007aff, #af52de, #ff3b30)' }}>
            <span className="sr-only">Custom folder color</span>
            <input type="color" value={normalizedColor} onChange={(event) => onColorChange(event.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
          </label>
        </div>
      </div>

      <div className="grid gap-2">
        <p className="type-subhead font-medium text-label">Icon</p>
        <div className="grid max-h-48 grid-cols-6 gap-1.5 overflow-y-auto rounded-xl sm:grid-cols-8">
          {folderIconOptions.map((option) => (
            <button
              key={option.url}
              type="button"
              onClick={() => onIconChange(option.url)}
              className={cn('pressable flex aspect-square items-center justify-center rounded-[10px] p-2', iconUrl === option.url ? 'bg-accent-tint ring-2 ring-accent' : 'bg-fill-2 hover:bg-fill')}
              title={option.label}
              aria-label={`Use ${option.label} icon`}
              aria-pressed={iconUrl === option.url}
            >
              <FolderIconGlyph url={option.url} color={normalizedColor} className="h-5 w-5" />
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

function ModalActions({ children }: { children: React.ReactNode }) {
  return <div className="mt-2 grid gap-2 sm:flex sm:justify-end">{children}</div>
}

export function AllFilesPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const activeFolderId = searchParams.get('folderId')
  const searchQuery = searchParams.get('q')?.trim() ?? ''
  const [uploadOpen, setUploadOpen] = useState(false)
  const [folderOpen, setFolderOpen] = useState(false)
  const [renameOpen, setRenameOpen] = useState(false)
  const [folderRenameOpen, setFolderRenameOpen] = useState(false)
  const [folderDeleteOpen, setFolderDeleteOpen] = useState(false)
  const [moveOpen, setMoveOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [detailOpen, setDetailOpen] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)
  const [shareUrl, setShareUrl] = useState('')
  const [copiedShareLink, setCopiedShareLink] = useState(false)
  const [previewUrl, setPreviewUrl] = useState('')
  const [previewError, setPreviewError] = useState('')
  const [previewLoading, setPreviewLoading] = useState(false)
  const [files, setFiles] = useState<FileItem[]>([])
  const [folders, setFolders] = useState<FolderItem[]>([])
  const [allFolders, setAllFolders] = useState<FolderItem[]>([])
  const [selectedFiles, setSelectedFiles] = useState<File[]>([])
  const [selectedFolderId, setSelectedFolderId] = useState('')
  const [isUploadDragging, setIsUploadDragging] = useState(false)
  const [folderName, setFolderName] = useState('')
  const [folderColor, setFolderColor] = useState(defaultFolderColor)
  const [folderIconUrl, setFolderIconUrl] = useState(defaultFolderIconUrl)
  const [renameValue, setRenameValue] = useState('')
  const [folderRenameValue, setFolderRenameValue] = useState('')
  const [folderRenameColor, setFolderRenameColor] = useState(defaultFolderColor)
  const [folderRenameIconUrl, setFolderRenameIconUrl] = useState(defaultFolderIconUrl)
  const [activeFile, setActiveFile] = useState<FileItem | null>(null)
  const [activeFolderForMenu, setActiveFolderForMenu] = useState<FolderItem | null>(null)
  const [selectedFileIds, setSelectedFileIds] = useState<Set<string>>(new Set())
  const [cutFolder, setCutFolder] = useState<FolderItem | null>(null)
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; file: FileItem | null }>({ x: 0, y: 0, file: null })
  const [folderContextMenu, setFolderContextMenu] = useState<{ x: number; y: number; folder: FolderItem | null }>({ x: 0, y: 0, folder: null })
  const [emptyContextMenu, setEmptyContextMenu] = useState<{ x: number; y: number; open: boolean }>({ x: 0, y: 0, open: false })
  const [message, setMessage] = useState('')
  const [gdrivePublicUrl, setGdrivePublicUrl] = useState('')
  const [makingPublic, setMakingPublic] = useState(false)
  const [loading, setLoading] = useState(false)
  const [syncingDrive, setSyncingDrive] = useState(false)
  const [fileViewMode, setFileViewMode] = useState<FileViewMode>(getStoredFileViewMode)
  const { uploadFiles } = useUpload()
  const [inviteOpen, setInviteOpen] = useState(false)
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState('viewer')
  const [inviteTargetType, setInviteTargetType] = useState<'file' | 'folder'>('file')
  const [inviteTargetId, setInviteTargetId] = useState('')
  const [inviteMessage, setInviteMessage] = useState('')
  const [inviting, setInviting] = useState(false)
  const previewVideoRef = useRef<HTMLVideoElement | null>(null)
  const [folderSizeScale, setFolderSizeScale] = useState<FolderSizeScale>(() => {
    const v = localStorage.getItem('chiragdrive:folder-size')
    return (v === 'xs' || v === 'sm' || v === 'md' || v === 'lg') ? v : 'md'
  })
  const { setHeaderActions } = useDriveLayoutActions()
  const [connectedAccounts, setConnectedAccounts] = useState<ConnectedAccount[]>([])
  const [selectedTargetAccountId, setSelectedTargetAccountId] = useState('')

  // Presentation-only state: skeletons on first load, spinners on modal actions.
  const [contentLoading, setContentLoading] = useState(true)
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false)
  const [modalPending, runModalAction] = usePending()

  function changeFolderSize(scale: FolderSizeScale) {
    setFolderSizeScale(scale)
    localStorage.setItem('chiragdrive:folder-size', scale)
  }

  async function loadFiles() {
    const params = new URLSearchParams()
    if (activeFolderId) params.set('folderId', activeFolderId)
    if (searchQuery) params.set('q', searchQuery)

    // Add advanced search filters
    const kind = searchParams.get('kind')
    const accountId = searchParams.get('accountId')
    const minSize = searchParams.get('minSize')
    const maxSize = searchParams.get('maxSize')
    const startDate = searchParams.get('startDate')
    const endDate = searchParams.get('endDate')

    if (kind) params.set('kind', kind)
    if (accountId) params.set('accountId', accountId)
    if (minSize) params.set('minSize', minSize)
    if (maxSize) params.set('maxSize', maxSize)
    if (startDate) params.set('startDate', startDate)
    if (endDate) params.set('endDate', endDate)

    const query = params.toString()
    const path = query ? `/files?${query}` : '/files'
    const data = await apiFetch<{ files: BackendFile[] }>(path)
    setFiles(data.files.map(mapFile))
  }

  async function loadFolders() {
    const visiblePath = activeFolderId ? `/folders?parentId=${activeFolderId}` : '/folders'
    const [visibleData, allData] = await Promise.all([
      apiFetch<{ folders: BackendFolder[] }>(visiblePath),
      apiFetch<{ folders: BackendFolder[] }>('/folders?all=1'),
    ])
    setFolders(visibleData.folders.map(mapFolder))
    setAllFolders(allData.folders.map(mapFolder))
  }

  async function loadAll() {
    await Promise.all([loadFiles(), loadFolders()])
  }

  async function handleDropItem(fileId: string, targetFolderId: string) {
    const fileIds = selectedFileIds.has(fileId) ? Array.from(selectedFileIds) : [fileId]
    setLoading(true)
    setMessage('')
    try {
      await apiFetch('/files/batch', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileIds, folderId: targetFolderId })
      })
      setMessage(`Successfully moved ${fileIds.length} item(s).`)
      loadAll().catch(() => undefined)
      setSelectedFileIds(new Set())
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Failed to move items')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    setContentLoading(true)
    loadAll()
      .catch((error) => setMessage(error instanceof Error ? error.message : 'Failed to load files'))
      .finally(() => {
        setContentLoading(false)
        setHasLoadedOnce(true)
      })
    setSelectedFileIds(new Set())
  }, [activeFolderId, searchQuery])

  useEffect(() => {
    async function loadConnectedAccounts() {
      try {
        const data = await apiFetch<{ accounts: ConnectedAccount[] }>('/connected-accounts')
        setConnectedAccounts(data.accounts || [])
      } catch (error) {
        console.error('Failed to load connected accounts:', error)
      }
    }
    loadConnectedAccounts()
  }, [])

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setContextMenu({ x: 0, y: 0, file: null })
      if (event.key === 'Escape') setFolderContextMenu({ x: 0, y: 0, folder: null })
      if (event.key === 'Escape') setEmptyContextMenu({ x: 0, y: 0, open: false })
      if (event.ctrlKey && event.key.toLowerCase() === 'x' && activeFolderForMenu) {
        event.preventDefault()
        cutSelectedFolder(activeFolderForMenu)
      }
      if (event.ctrlKey && event.key.toLowerCase() === 'v' && cutFolder) {
        event.preventDefault()
        pasteFolder().catch((error) => setMessage(error instanceof Error ? error.message : 'Failed to paste folder'))
      }
    }

    function onOpenMoveShortcut(e: Event) {
      const file = (e as CustomEvent).detail as FileItem
      setActiveFile(file)
      setSelectedFolderId(file.folderId || '')
      setMoveOpen(true)
    }

    window.addEventListener('keydown', onKey)
    window.addEventListener('chiragdrive:open-move-modal', onOpenMoveShortcut)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('chiragdrive:open-move-modal', onOpenMoveShortcut)
    }
  }, [activeFolderForMenu, cutFolder, activeFolderId])

  useEffect(() => {
    if (!previewOpen || !activeFile?.mimeType?.startsWith('video/') || !previewVideoRef.current) return undefined
    let disposed = false
    let player: { destroy: () => void } | null = null

    ensurePlyr().then(() => {
      if (disposed || !previewVideoRef.current) return
      player = createPlyr(previewVideoRef.current)
    }).catch(() => undefined)

    return () => {
      disposed = true
      player?.destroy()
    }
  }, [previewOpen, activeFile?.mimeType, previewUrl])

  async function createFolder(event: FormEvent) {
    event.preventDefault()
    await apiFetch('/folders', { method: 'POST', body: JSON.stringify({ name: folderName, color: folderColor, iconUrl: folderIconUrl, parentId: activeFolderId ?? null }) })
    setFolderName('')
    setFolderColor(defaultFolderColor)
    setFolderIconUrl(defaultFolderIconUrl)
    setFolderOpen(false)
    await loadFolders()
  }

  async function uploadFile(event: FormEvent) {
    event.preventDefault()
    if (selectedFiles.length === 0) return
    setLoading(true)
    setMessage('')

    const uploadingFiles = [...selectedFiles]
    const targetFolderId = activeFolderId || selectedFolderId
    const targetAccountId = selectedTargetAccountId || null

    setSelectedFiles([])
    setSelectedFolderId('')
    setSelectedTargetAccountId('')
    setUploadOpen(false)

    try {
      await uploadFiles(uploadingFiles, targetFolderId, targetAccountId)
    } catch (err) {
      console.error('Upload initiation failed:', err)
    } finally {
      setLoading(false)
    }
  }


  async function syncGoogleDrive() {
    setSyncingDrive(true)
    setMessage('')
    try {
      const response = await apiFetch<{ results: { created: number; updated: number; deleted: number }[] }>('/files/sync-google', { method: 'POST', body: JSON.stringify({}) })

      let created = 0, updated = 0, deleted = 0
      for (const res of response.results) {
        created += res.created
        updated += res.updated
        deleted += res.deleted
      }
      const accounts = response.results.length

      setMessage(`Google Drive synced. ${created} added, ${updated} updated, ${deleted} removed across ${accounts} account${accounts === 1 ? '' : 's'}.`)
      await loadAll()
      window.dispatchEvent(new Event('chiragdrive:storage-changed'))
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Failed to sync Google Drive')
    } finally {
      setSyncingDrive(false)
    }
  }

  function selectUploadFiles(files: FileList | File[] | null | undefined) {
    if (!files) return
    const nextFiles = Array.from(files)
    if (nextFiles.length === 0) return
    setSelectedFiles(nextFiles)
  }

  function removeUploadFile(index: number) {
    setSelectedFiles((files) => files.filter((_, fileIndex) => fileIndex !== index))
  }

  function handleUploadDrag(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault()
    event.stopPropagation()
    if (event.type === 'dragenter' || event.type === 'dragover') setIsUploadDragging(true)
    if (event.type === 'dragleave' || event.type === 'drop') setIsUploadDragging(false)
    if (event.type === 'drop') selectUploadFiles(event.dataTransfer.files)
  }



  function openContext(event: MouseEvent<HTMLElement>, file: FileItem) {
    event.preventDefault()
    event.stopPropagation()
    setActiveFile(file)
    setContextMenu({ x: event.clientX, y: event.clientY, file })
  }

  function toggleFileSelection(file: FileItem) {
    if (!file.id) return
    setSelectedFileIds((current) => {
      const next = new Set(current)
      if (next.has(file.id!)) next.delete(file.id!)
      else next.add(file.id!)
      return next
    })
  }

  function toggleAllVisibleFiles() {
    const visibleIds = files.map((file) => file.id).filter(Boolean) as string[]
    const allSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedFileIds.has(id))
    setSelectedFileIds(allSelected ? new Set() : new Set(visibleIds))
  }

  function clearSelection() {
    setSelectedFileIds(new Set())
  }

  function changeFileViewMode(mode: FileViewMode) {
    setFileViewMode(mode)
    localStorage.setItem(fileViewStorageKey, mode)
  }

  function openFolderMenu(event: MouseEvent<HTMLElement>, folder: FolderItem) {
    event.preventDefault()
    event.stopPropagation()
    setActiveFolderForMenu(folder)
    setFolderContextMenu({ x: event.clientX, y: event.clientY, folder })
  }

  function openFolder(folder: FolderItem) {
    if (!folder.id) return
    setSearchParams(searchQuery ? { folderId: folder.id, q: searchQuery } : { folderId: folder.id })
  }

  function openFolderById(folderId: string) {
    setSearchParams(searchQuery ? { folderId, q: searchQuery } : { folderId })
  }

  function openEmptyContextMenu(event: MouseEvent<HTMLElement>) {
    event.preventDefault()
    setEmptyContextMenu({ x: event.clientX, y: event.clientY, open: true })
  }

  function closeFolder() {
    setSearchParams(searchQuery ? { q: searchQuery } : {})
  }

  async function viewFile() {
    if (!activeFile?.id) return
    setPreviewUrl('')
    setPreviewError('')
    setPreviewLoading(true)
    setPreviewOpen(true)
    setContextMenu({ x: 0, y: 0, file: null })
    try {
      const data = await apiFetch<{ path?: string; url: string }>(`/files/${activeFile.id}/preview-token`, { method: 'POST' })
      const previewPath = data.path ?? new URL(data.url).pathname
      setPreviewUrl(`${API_URL}${previewPath}`)
    } catch (error) {
      setPreviewError(error instanceof Error ? error.message : 'Failed to load preview')
    } finally {
      setPreviewLoading(false)
    }
  }

  async function downloadFile() {
    if (!activeFile?.id) return
    const response = await fetch(`${API_URL}/files/${activeFile.id}/download`, { headers: { Authorization: `Bearer ${getAccessToken()}` } })
    if (!response.ok) throw new Error('Download failed')
    const blob = await response.blob()
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = activeFile.name
    link.click()
    URL.revokeObjectURL(url)
    setContextMenu({ x: 0, y: 0, file: null })
  }

  async function downloadBatchAsZip() {
    const selectedIds = [...selectedFileIds]
    if (selectedIds.length === 0) return
    setLoading(true)
    setMessage('')
    try {
      const response = await fetch(`${API_URL}/files/batch-download`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${getAccessToken()}`
        },
        body: JSON.stringify({ fileIds: selectedIds })
      })
      if (!response.ok) throw new Error('Failed to download ZIP file')
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = 'chiragdrive-download.zip'
      link.click()
      URL.revokeObjectURL(url)
      clearSelection()
      setMessage('Batch download complete.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Batch download failed')
    } finally {
      setLoading(false)
    }
  }


  async function renameFile(event: FormEvent) {
    event.preventDefault()
    if (!activeFile?.id) return
    await apiFetch(`/files/${activeFile.id}`, { method: 'PATCH', body: JSON.stringify({ name: renameValue }) })
    setRenameOpen(false)
    await loadFiles()
  }

  async function moveFile(event: FormEvent) {
    event.preventDefault()
    const selectedIds = [...selectedFileIds]
    if (selectedIds.length > 0) await apiFetch('/files/batch', { method: 'PATCH', body: JSON.stringify({ fileIds: selectedIds, folderId: selectedFolderId || null }) })
    else if (activeFile?.id) await apiFetch(`/files/${activeFile.id}`, { method: 'PATCH', body: JSON.stringify({ folderId: selectedFolderId || null }) })
    else return
    setMoveOpen(false)
    setSelectedFolderId('')
    clearSelection()
    await loadFiles()
  }

  async function deleteFile() {
    const selectedIds = [...selectedFileIds]
    if (selectedIds.length > 0) await apiFetch('/files/batch', { method: 'DELETE', body: JSON.stringify({ fileIds: selectedIds }) })
    else if (activeFile?.id) await apiFetch(`/files/${activeFile.id}`, { method: 'DELETE' })
    else return
    setDeleteOpen(false)
    clearSelection()
    await loadFiles()
    window.dispatchEvent(new Event('chiragdrive:storage-changed'))
  }

  async function toggleStar() {
    const file = activeFile
    setContextMenu({ x: 0, y: 0, file: null })
    if (!file?.id) return
    try {
      await updateFileFlags(file.id, { starred: !file.starred })
      toast(file.starred ? 'Removed from Starred' : 'Added to Starred', { description: file.name })
      await loadFiles()
    } catch (error) {
      toast('Couldn’t update star', { tone: 'error', description: error instanceof Error ? error.message : undefined })
    }
  }

  async function archiveFile() {
    const file = activeFile
    setContextMenu({ x: 0, y: 0, file: null })
    if (!file?.id) return
    try {
      await updateFileFlags(file.id, { archived: true })
      toast('Archived', { description: `${file.name} is now in Archived.` })
      await loadFiles()
    } catch (error) {
      toast('Couldn’t archive file', { tone: 'error', description: error instanceof Error ? error.message : undefined })
    }
  }

  async function shareFile() {
    if (!activeFile?.id) return
    const data = await apiFetch<{ url: string }>(`/files/${activeFile.id}/share`, { method: 'POST' })
    setShareUrl(data.url)
    setCopiedShareLink(false)
    setGdrivePublicUrl('')
    setMakingPublic(false)
    setShareOpen(true)
    setContextMenu({ x: 0, y: 0, file: null })
  }

  async function copyShareLinkDirect() {
    if (!activeFile?.id) return
    try {
      const data = await apiFetch<{ url: string | null }>(`/files/${activeFile.id}/view-url`)
      if (data.url) {
        await navigator.clipboard.writeText(data.url)
        setMessage('Google Drive link copied to clipboard!')
        setTimeout(() => setMessage(''), 2500)
      } else {
        const shareData = await apiFetch<{ url: string }>(`/files/${activeFile.id}/share`, { method: 'POST' })
        await navigator.clipboard.writeText(shareData.url)
        setMessage('Share link copied to clipboard!')
        setTimeout(() => setMessage(''), 2500)
      }
    } catch (err: any) {
      setMessage('Failed to copy link: ' + (err.message || err))
      setTimeout(() => setMessage(''), 2500)
    }
    setContextMenu({ x: 0, y: 0, file: null })
  }

  async function inviteToFile() {
    if (!activeFile?.id) return
    setInviteTargetType('file')
    setInviteTargetId(activeFile.id)
    setInviteOpen(true)
    setContextMenu({ x: 0, y: 0, file: null })
  }

  async function inviteToFolder() {
    if (!activeFolderForMenu?.id) return
    setInviteTargetType('folder')
    setInviteTargetId(activeFolderForMenu.id)
    setInviteOpen(true)
    setFolderContextMenu({ x: 0, y: 0, folder: null })
  }

  async function copyFolderLink() {
    if (!activeFolderForMenu?.id) return
    let url = `${window.location.origin}${BASE_PATH}/all-files?folderId=${activeFolderForMenu.id}`
    if (activeFolderForMenu.providerFolderId) {
      url = `https://drive.google.com/open?id=${activeFolderForMenu.providerFolderId}`
    }
    await navigator.clipboard.writeText(url)
    setMessage('Folder link copied to clipboard!')
    setTimeout(() => setMessage(''), 2500)
    setFolderContextMenu({ x: 0, y: 0, folder: null })
  }

  async function sendInvite(event: FormEvent) {
    event.preventDefault()
    if (!inviteTargetId) return
    setInviting(true)
    setInviteMessage('')
    try {
      await apiFetch('/invites', { method: 'POST', body: JSON.stringify({ email: inviteEmail, role: inviteRole, targetType: inviteTargetType, targetId: inviteTargetId }) })
      setInviteEmail('')
      setInviteRole('viewer')
      setInviteMessage('Invite saved. Member will appear in Shared.')
      window.dispatchEvent(new Event('chiragdrive:invites-changed'))
    } catch (error) {
      setInviteMessage(error instanceof Error ? error.message : 'Failed to send invite')
    } finally {
      setInviting(false)
    }
  }

  async function copyShareLink() {
    await navigator.clipboard.writeText(shareUrl)
    setCopiedShareLink(true)
    window.setTimeout(() => setCopiedShareLink(false), 1600)
  }

  async function renameFolder(event: FormEvent) {
    event.preventDefault()
    if (!activeFolderForMenu?.id) return
    await apiFetch(`/folders/${activeFolderForMenu.id}`, { method: 'PATCH', body: JSON.stringify({ name: folderRenameValue, color: folderRenameColor, iconUrl: folderRenameIconUrl }) })
    setFolderRenameOpen(false)
    await loadFolders()
  }

  async function deleteFolder() {
    if (!activeFolderForMenu?.id) return
    await apiFetch(`/folders/${activeFolderForMenu.id}`, { method: 'DELETE' })
    setFolderDeleteOpen(false)
    await loadFolders()
  }

  function cutSelectedFolder(folder: FolderItem | null) {
    if (!folder?.id) return
    setCutFolder(folder)
    setFolderContextMenu({ x: 0, y: 0, folder: null })
    setMessage(`Folder "${folder.name}" ready to move. Open target folder and press Ctrl+V.`)
  }

  async function pasteFolder() {
    if (!cutFolder?.id) return
    await apiFetch(`/folders/${cutFolder.id}`, { method: 'PATCH', body: JSON.stringify({ parentId: activeFolderId ?? null }) })
    setMessage(`Folder "${cutFolder.name}" moved.`)
    setCutFolder(null)
    await loadFolders()
  }

  function closePreview() {
    setPreviewUrl('')
    setPreviewError('')
    setPreviewLoading(false)
    setPreviewOpen(false)
  }

  useEffect(() => {
    function handleUploadCompleted() {
      loadAll().catch(() => undefined)
    }
    window.addEventListener('chiragdrive:upload-completed', handleUploadCompleted)
    return () => window.removeEventListener('chiragdrive:upload-completed', handleUploadCompleted)
  }, [activeFolderId])

  useEffect(() => {
    setHeaderActions(
      <>
        <Button size="sm" variant="ghost" disabled={syncingDrive} onClick={syncGoogleDrive} title="Pull in changes made directly in Google Drive">
          {syncingDrive ? <Spinner className="h-4 w-4" /> : <RefreshCw className="h-4 w-4" />}
          {syncingDrive ? 'Syncing…' : 'Sync Drive'}
        </Button>
        <Button size="sm" variant="secondary" onClick={() => setFolderOpen(true)}>
          <FolderPlus className="h-4 w-4" />New Folder
        </Button>
        <Button size="sm" onClick={() => setUploadOpen(true)}>
          <Upload className="h-4 w-4" />Upload
        </Button>
      </>
    )
  }, [syncingDrive, folderSizeScale])

  // Page-specific toolbar actions shouldn't linger on other pages.
  useEffect(() => () => setHeaderActions(null), [])


  const activeFolder = allFolders.find((folder) => folder.id === activeFolderId)
  const folderBreadcrumbs = (() => {
    if (!activeFolder) return []
    const foldersById = new Map(allFolders.map((folder) => [folder.id, folder]))
    const path: FolderItem[] = []
    const visited = new Set<string>()
    let current: FolderItem | undefined = activeFolder
    while (current?.id && !visited.has(current.id)) {
      path.unshift(current)
      visited.add(current.id)
      current = current.parentId ? foldersById.get(current.parentId) : undefined
    }
    return path
  })()
  const allVisibleSelected = files.length > 0 && files.every((file) => file.id && selectedFileIds.has(file.id))
  const activePreviewKind = getPreviewKind(activeFile?.mimeType)
  const showSkeleton = contentLoading && !hasLoadedOnce
  const totalSelectedUploadBytes = selectedFiles.reduce((total, file) => total + file.size, 0)

  const summary = [
    folders.length ? `${folders.length} folder${folders.length === 1 ? '' : 's'}` : null,
    `${files.length} file${files.length === 1 ? '' : 's'}`,
  ].filter(Boolean).join(' · ')

  function clearSearch() {
    setSearchParams(activeFolderId ? { folderId: activeFolderId } : {})
  }

  const sectionTitle = 'type-title-3 text-label'

  return (
    <>
      <div onContextMenu={openEmptyContextMenu} className="min-h-[620px] w-full min-w-0">
        {activeFolder ? (
          <nav aria-label="Folder path" className="animate-rise type-subhead mb-2 flex min-w-0 flex-wrap items-center gap-0.5 text-label-2">
            <button type="button" className="rounded-md px-1 py-0.5 hover:bg-fill-2 hover:text-label" onClick={closeFolder}>All Files</button>
            {folderBreadcrumbs.map((folder, index) => (
              <Fragment key={folder.id}>
                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-label-3" />
                {index === folderBreadcrumbs.length - 1 ? (
                  <span className="truncate px-1 font-medium text-label" aria-current="page">{folder.name}</span>
                ) : (
                  <button type="button" className="max-w-[12rem] truncate rounded-md px-1 py-0.5 hover:bg-fill-2 hover:text-label" onClick={() => folder.id && openFolderById(folder.id)}>{folder.name}</button>
                )}
              </Fragment>
            ))}
          </nav>
        ) : null}

        <PageHeader
          title={activeFolder ? (
            <span className="flex min-w-0 items-center gap-3">
              <FolderVisual folder={activeFolder} className="h-9 w-9 shrink-0" />
              <span className="truncate">{activeFolder.name}</span>
            </span>
          ) : searchQuery ? 'Search Results' : 'All Files'}
          description={showSkeleton ? undefined : searchQuery ? (
            <span className="inline-flex flex-wrap items-center gap-x-2">
              <span>{files.length} result{files.length === 1 ? '' : 's'} for “{searchQuery}”</span>
              <button type="button" onClick={clearSearch} className="font-medium text-accent hover:underline">Clear search</button>
            </span>
          ) : summary}
        />

        {/* Phone/tablet actions (desktop uses the toolbar) */}
        <div className="mt-4 flex flex-wrap items-center gap-2 lg:hidden">
          <Button size="sm" onClick={() => setUploadOpen(true)}><Upload className="h-4 w-4" />Upload</Button>
          <Button size="sm" variant="secondary" onClick={() => setFolderOpen(true)}><FolderPlus className="h-4 w-4" />New Folder</Button>
          <Button size="sm" variant="secondary" disabled={syncingDrive} onClick={syncGoogleDrive}>
            {syncingDrive ? <Spinner className="h-4 w-4" /> : <RefreshCw className="h-4 w-4" />}{syncingDrive ? 'Syncing…' : 'Sync'}
          </Button>
        </div>

        <div className="mt-4 grid gap-2 empty:hidden">
          {message ? <Banner tone="accent" onDismiss={() => setMessage('')}>{message}</Banner> : null}
          {cutFolder ? (
            <Banner tone="warning" title={`“${cutFolder.name}” is ready to move`}>
              <span className="inline-flex items-center gap-1.5"><ClipboardPaste className="h-3.5 w-3.5" />Open the destination, then press Ctrl+V or right-click an empty area and choose Paste.</span>
            </Banner>
          ) : null}
        </div>

        {/* Folders */}
        {showSkeleton ? (
          <section className="mt-8">
            <Skeleton className="h-5 w-24" />
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-5">
              {Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-36 rounded-2xl" />)}
            </div>
          </section>
        ) : folders.length > 0 ? (
          <section className={cn('mt-8 transition-opacity duration-200', contentLoading && 'opacity-60')}>
            <h2 className={sectionTitle}>Folders</h2>
            <div className="mt-3">
              <FolderGrid items={folders} mobileTwoColumns={!activeFolder} sizeScale={folderSizeScale} onFolderMenu={openFolderMenu} onFolderOpen={openFolder} onDropItem={handleDropItem} />
            </div>
          </section>
        ) : !activeFolder && !searchQuery ? (
          <section className="mt-8">
            <h2 className={sectionTitle}>Folders</h2>
            <button type="button" onClick={() => setFolderOpen(true)} className="pressable mt-3 flex w-full items-center gap-3 rounded-2xl border border-dashed border-separator-strong px-4 py-4 text-left hover:bg-fill-2">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-tint text-accent"><FolderPlus className="h-5 w-5" /></span>
              <span className="min-w-0">
                <span className="type-subhead block font-medium text-label">Create your first folder</span>
                <span className="type-footnote block text-label-2">Folders keep uploads organised here. Drive stays tidy either way.</span>
              </span>
            </button>
          </section>
        ) : null}

        {/* Files */}
        <section className="mt-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className={sectionTitle}>Files</h2>
            <div className="flex items-center gap-2">
              <SegmentedControl
                aria-label="Icon size"
                size="sm"
                value={folderSizeScale}
                onChange={changeFolderSize}
                options={sizeOptions}
                className={cn(fileViewMode === 'list' && folders.length === 0 && 'hidden')}
              />
              <SegmentedControl
                aria-label="View as"
                size="sm"
                value={fileViewMode}
                onChange={changeFileViewMode}
                options={[
                  { value: 'list', icon: <List />, title: 'View as list' },
                  { value: 'grid', icon: <LayoutGrid />, title: 'View as icons' },
                ]}
              />
            </div>
          </div>

          <div className={cn('mt-3 transition-opacity duration-200', contentLoading && hasLoadedOnce && 'opacity-60')}>
            {showSkeleton ? (
              <div className="overflow-hidden rounded-2xl bg-surface shadow-card">
                {Array.from({ length: 6 }, (_, i) => (
                  <div key={i} className="flex h-12 items-center gap-3 border-b border-separator px-4 last:border-b-0">
                    <Skeleton className="h-4 w-4 rounded" />
                    <Skeleton className="h-8 w-8" />
                    <Skeleton className="h-3.5 w-48 max-w-[40%]" />
                    <div className="flex-1" />
                    <Skeleton className="hidden h-3 w-20 sm:block" />
                    <Skeleton className="hidden h-3 w-14 sm:block" />
                  </div>
                ))}
              </div>
            ) : files.length === 0 ? (
              <div className="rounded-2xl bg-surface shadow-card">
                {searchQuery ? (
                  <EmptyState icon={<SearchX />} title="No results" description={`Nothing matches “${searchQuery}”. Check the spelling or try fewer filters.`} action={<Button variant="secondary" size="sm" onClick={clearSearch}>Clear Search</Button>} />
                ) : activeFolder ? (
                  <EmptyState icon={<FolderSearch />} title="This folder is empty" description="Upload files here, or drag files from All Files onto this folder." action={<Button size="sm" onClick={() => setUploadOpen(true)}><Upload className="h-4 w-4" />Upload Files</Button>} />
                ) : (
                  <EmptyState icon={<CloudUpload />} title="No files yet" description="Connect Google Drive or S3 in Settings, then upload your first file. It goes straight to your storage." action={<Button size="sm" onClick={() => setUploadOpen(true)}><Upload className="h-4 w-4" />Upload Files</Button>} />
                )}
              </div>
            ) : fileViewMode === 'grid' ? (
              <FileGrid files={files} selectedFileIds={selectedFileIds} sizeScale={folderSizeScale} onToggleFile={toggleFileSelection} onFileContextMenu={openContext} />
            ) : (
              <FileTable files={files} selectedFileIds={selectedFileIds} allSelected={allVisibleSelected} onToggleFile={toggleFileSelection} onToggleAll={toggleAllVisibleFiles} onFileContextMenu={openContext} />
            )}
          </div>
        </section>
      </div>

      {/* Selection toolbar */}
      {selectedFileIds.size > 0 ? (
        <div className="fixed inset-x-3 bottom-4 z-30 flex justify-center sm:bottom-6 lg:left-[248px]">
          <div role="toolbar" aria-label="Selection actions" className="animate-rise material-thick flex max-w-full items-center gap-1 rounded-2xl p-1.5 shadow-float">
            <span className="type-subhead whitespace-nowrap px-2.5 font-semibold tabular-nums text-label">{selectedFileIds.size} selected</span>
            <span className="h-5 w-px bg-separator" aria-hidden />
            <Button size="sm" variant="ghost" className="text-label" loading={loading} onClick={downloadBatchAsZip}>{loading ? null : <Download className="h-4 w-4" />}<span className="hidden sm:inline">Download</span> ZIP</Button>
            <Button size="sm" variant="ghost" className="text-label" onClick={() => setMoveOpen(true)}><FolderInput className="h-4 w-4" />Move</Button>
            <Button size="sm" variant="danger" onClick={() => setDeleteOpen(true)}><Trash2 className="h-4 w-4" /><span className="hidden sm:inline">Delete</span></Button>
            <span className="h-5 w-px bg-separator" aria-hidden />
            <Button size="icon-sm" variant="ghost" onClick={clearSelection} aria-label="Clear selection" title="Clear selection"><X className="h-4 w-4" /></Button>
          </div>
        </div>
      ) : null}

      <EmptyAreaContextMenu x={emptyContextMenu.x} y={emptyContextMenu.y} open={emptyContextMenu.open} canPasteFolder={Boolean(cutFolder)} onClose={() => setEmptyContextMenu({ x: 0, y: 0, open: false })} onUpload={() => { setUploadOpen(true); setEmptyContextMenu({ x: 0, y: 0, open: false }) }} onCreateFolder={() => { setFolderOpen(true); setEmptyContextMenu({ x: 0, y: 0, open: false }) }} onPasteFolder={() => { pasteFolder().catch((error) => setMessage(error instanceof Error ? error.message : 'Failed to paste folder')); setEmptyContextMenu({ x: 0, y: 0, open: false }) }} />
      <FileContextMenu x={contextMenu.x} y={contextMenu.y} file={contextMenu.file} onClose={() => setContextMenu({ x: 0, y: 0, file: null })} onView={viewFile} onDownload={downloadFile} onRename={() => { setRenameValue(activeFile?.name ?? ''); setRenameOpen(true); setContextMenu({ x: 0, y: 0, file: null }) }} onMove={() => { setMoveOpen(true); setContextMenu({ x: 0, y: 0, file: null }) }} onDetails={() => { setDetailOpen(true); setContextMenu({ x: 0, y: 0, file: null }) }} onShare={shareFile} onCopyLink={copyShareLinkDirect} onInvite={inviteToFile} onToggleStar={toggleStar} onArchive={archiveFile} onDelete={() => { setDeleteOpen(true); setContextMenu({ x: 0, y: 0, file: null }) }} />
      <FolderContextMenu x={folderContextMenu.x} y={folderContextMenu.y} folder={folderContextMenu.folder} onClose={() => setFolderContextMenu({ x: 0, y: 0, folder: null })} onCut={() => cutSelectedFolder(activeFolderForMenu)} onRename={() => { setFolderRenameValue(activeFolderForMenu?.name ?? ''); setFolderRenameColor(normalizeFolderColor(activeFolderForMenu?.color)); setFolderRenameIconUrl(activeFolderForMenu?.iconUrl ?? defaultFolderIconUrl); setFolderRenameOpen(true); setFolderContextMenu({ x: 0, y: 0, folder: null }) }} onInvite={inviteToFolder} onCopyLink={copyFolderLink} onDelete={() => { setFolderDeleteOpen(true); setFolderContextMenu({ x: 0, y: 0, folder: null }) }} />
      <FileDetailsDrawer open={detailOpen} file={activeFile} onClose={() => setDetailOpen(false)} />

      {/* Upload */}
      <DummyModal open={uploadOpen} title="Upload Files" description="Files stream straight to your connected storage." icon={<Upload />} onClose={() => setUploadOpen(false)} className="sm:max-w-lg">
        <form onSubmit={uploadFile} className="grid gap-5">
          <label
            onDragEnter={handleUploadDrag}
            onDragOver={handleUploadDrag}
            onDragLeave={handleUploadDrag}
            onDrop={handleUploadDrag}
            className={cn(
              'grid cursor-pointer justify-items-center gap-1.5 rounded-2xl border-[1.5px] border-dashed px-4 py-8 text-center transition-[background-color,border-color,transform] duration-200 ease-apple',
              isUploadDragging ? 'scale-[1.01] border-accent bg-accent-tint' : 'border-separator-strong bg-fill-2 hover:border-accent/60 hover:bg-fill',
            )}
          >
            <span className={cn('mb-1.5 flex h-12 w-12 items-center justify-center rounded-full transition-colors', isUploadDragging ? 'bg-accent text-on-accent' : 'bg-surface text-accent shadow-card')}>
              <CloudUpload className="h-6 w-6" />
            </span>
            <span className="type-headline text-label">{isUploadDragging ? 'Drop to add' : 'Drop files here'}</span>
            <span className="type-subhead text-label-2">or <span className="font-medium text-accent">choose files</span> from your computer</span>
            <Input type="file" className="sr-only" multiple onChange={(event) => selectUploadFiles(event.target.files)} required={selectedFiles.length === 0} />
          </label>

          {selectedFiles.length > 0 ? (
            <div className="overflow-hidden rounded-xl bg-fill-2">
              <div className="type-footnote flex items-center justify-between gap-3 px-3.5 py-2 text-label-2">
                <span className="font-medium text-label">{selectedFiles.length} file{selectedFiles.length === 1 ? '' : 's'}</span>
                <span className="tabular-nums">{formatBytes(totalSelectedUploadBytes)}</span>
              </div>
              <ul className="max-h-48 divide-y divide-separator overflow-y-auto border-t border-separator">
                {selectedFiles.map((file, index) => (
                  <li key={`${file.name}-${file.size}-${index}`} className="flex min-w-0 items-center gap-3 px-3.5 py-2">
                    <FileIcon kind={mimeToKind(file.type)} className="h-7 w-7 rounded-md p-1.5" />
                    <span className="type-subhead min-w-0 flex-1 truncate text-label" title={file.name}>{file.name}</span>
                    <span className="type-caption shrink-0 tabular-nums text-label-2">{formatBytes(file.size)}</span>
                    <button type="button" className="pressable flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-label-3 hover:bg-fill hover:text-danger" onClick={() => removeUploadFile(index)} aria-label={`Remove ${file.name}`}><X className="h-3.5 w-3.5" /></button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            {activeFolder ? (
              <Field label="Destination">
                <div className="field flex h-10 items-center gap-2 bg-fill-2">
                  <FolderVisual folder={activeFolder} className="h-4 w-4" />
                  <span className="truncate">{activeFolder.name}</span>
                </div>
              </Field>
            ) : (
              <Field label="Folder" hint="Optional">
                <Select value={selectedFolderId} onChange={(event) => setSelectedFolderId(event.target.value)}>
                  <option value="">No folder</option>
                  {allFolders.map((folder) => <option key={folder.id} value={folder.id}>{folder.name}</option>)}
                </Select>
              </Field>
            )}
            <Field label="Storage account" hint={selectedTargetAccountId ? undefined : 'Picks the account with room'}>
              <Select value={selectedTargetAccountId} onChange={(event) => setSelectedTargetAccountId(event.target.value)}>
                <option value="">Automatic</option>
                {connectedAccounts.map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.email || account.displayName || account.id} ({account.provider === 's3' ? 'S3' : 'Google Drive'})
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <ModalActions>
            <Button type="button" variant="secondary" onClick={() => setUploadOpen(false)}>Cancel</Button>
            <Button loading={loading} disabled={selectedFiles.length === 0}>{loading ? 'Uploading…' : `Upload${selectedFiles.length > 1 ? ` ${selectedFiles.length} Files` : ''}`}</Button>
          </ModalActions>
        </form>
      </DummyModal>

      {/* New folder */}
      <DummyModal open={folderOpen} title="New Folder" description="Folders organise files inside ChiragDrive." icon={<FolderPlus />} onClose={() => setFolderOpen(false)}>
        <form onSubmit={(event) => { event.preventDefault(); runModalAction(async () => { await createFolder(event); toast('Folder created') }, 'Couldn’t create folder') }} className="grid gap-5">
          <Field label="Name">
            <Input value={folderName} onChange={(event) => setFolderName(event.target.value)} placeholder="Project Assets" required autoFocus />
          </Field>
          <FolderAppearanceFields name={folderName} color={folderColor} iconUrl={folderIconUrl} onColorChange={setFolderColor} onIconChange={setFolderIconUrl} />
          <ModalActions>
            <Button type="button" variant="secondary" onClick={() => setFolderOpen(false)}>Cancel</Button>
            <Button loading={modalPending}>Create Folder</Button>
          </ModalActions>
        </form>
      </DummyModal>

      {/* Rename file */}
      <DummyModal open={renameOpen} title="Rename" description={activeFile?.name ?? ''} onClose={() => setRenameOpen(false)}>
        <form onSubmit={(event) => { event.preventDefault(); runModalAction(async () => { await renameFile(event); toast('Renamed') }, 'Couldn’t rename file') }} className="grid gap-4">
          <Input value={renameValue} onChange={(event) => setRenameValue(event.target.value)} onFocus={selectBaseName} aria-label="New name" required autoFocus />
          <ModalActions>
            <Button type="button" variant="secondary" onClick={() => setRenameOpen(false)}>Cancel</Button>
            <Button loading={modalPending}>Rename</Button>
          </ModalActions>
        </form>
      </DummyModal>

      {/* Move */}
      <DummyModal open={moveOpen} title="Move to Folder" description={selectedFileIds.size > 0 ? `${selectedFileIds.size} file${selectedFileIds.size === 1 ? '' : 's'} selected` : activeFile?.name ?? ''} icon={<FolderInput />} onClose={() => setMoveOpen(false)}>
        <form onSubmit={(event) => { event.preventDefault(); runModalAction(async () => { await moveFile(event); toast('Moved') }, 'Couldn’t move files') }} className="grid gap-4">
          <Field label="Destination">
            <Select value={selectedFolderId} onChange={(event) => setSelectedFolderId(event.target.value)}>
              <option value="">No folder (All Files)</option>
              {allFolders.map((folder) => <option key={folder.id} value={folder.id}>{folder.name}</option>)}
            </Select>
          </Field>
          <ModalActions>
            <Button type="button" variant="secondary" onClick={() => setMoveOpen(false)}>Cancel</Button>
            <Button loading={modalPending}>Move</Button>
          </ModalActions>
        </form>
      </DummyModal>

      {/* Delete files */}
      <DummyModal
        open={deleteOpen}
        title={selectedFileIds.size > 0 ? `Move ${selectedFileIds.size} file${selectedFileIds.size === 1 ? '' : 's'} to Recycle Bin?` : `Move “${activeFile?.name ?? 'file'}” to Recycle Bin?`}
        description="You can restore items from the Recycle Bin."
        onClose={() => setDeleteOpen(false)}
      >
        <ModalActions>
          <Button variant="secondary" onClick={() => setDeleteOpen(false)}>Cancel</Button>
          <Button variant="destructive" loading={modalPending} onClick={() => runModalAction(async () => { await deleteFile(); toast('Moved to Recycle Bin') }, 'Couldn’t delete')}>Move to Recycle Bin</Button>
        </ModalActions>
      </DummyModal>

      {/* Share link */}
      <DummyModal open={shareOpen} title="Share Link" description={activeFile?.name ?? ''} icon={<Link2 />} onClose={() => setShareOpen(false)}>
        <div className="grid gap-5">
          <Field label="Public link" hint="Anyone with the link can view and download. No Google sign-in needed.">
            <div className="flex gap-2">
              <Input value={shareUrl} readOnly onFocus={(event) => event.target.select()} className="font-mono text-[0.8125rem]" aria-label="Share link" />
              <Button type="button" variant={copiedShareLink ? 'soft' : 'default'} onClick={copyShareLink} className="shrink-0">
                {copiedShareLink ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copiedShareLink ? 'Copied' : 'Copy'}
              </Button>
            </div>
          </Field>

          {activeFile?.provider === 'google_drive' && (
            <div className="grid gap-3 border-t border-separator pt-5">
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-fill-2 text-label-2"><Globe className="h-[18px] w-[18px]" /></span>
                <div>
                  <p className="type-subhead font-semibold text-label">Google Drive direct link</p>
                  <p className="type-footnote text-label-2">Makes this file public (view only) on Google Drive so external tools can open it.</p>
                </div>
              </div>
              {gdrivePublicUrl ? (
                <div className="grid gap-2">
                  <Input value={gdrivePublicUrl} readOnly className="font-mono text-[0.8125rem]" />
                  <Banner tone="success">Public link created and copied.</Banner>
                </div>
              ) : (
                <Button
                  variant="soft"
                  loading={makingPublic}
                  onClick={async () => {
                    if (!activeFile?.id) return
                    setMakingPublic(true)
                    try {
                      const res = await apiFetch<{ url: string }>('/files/' + activeFile.id + '/public-permission', { method: 'POST' })
                      setGdrivePublicUrl(res.url)
                      await navigator.clipboard.writeText(res.url)
                    } catch (err: any) {
                      toast('Couldn’t make the file public', { tone: 'error', description: err?.message || String(err) })
                    } finally {
                      setMakingPublic(false)
                    }
                  }}
                  className="w-full"
                >
                  {makingPublic ? 'Making Public…' : 'Make Public & Copy Drive Link'}
                </Button>
              )}
            </div>
          )}

          <ModalActions>
            <Button variant="secondary" onClick={() => setShareOpen(false)}>Done</Button>
          </ModalActions>
        </div>
      </DummyModal>

      {/* Rename folder */}
      <DummyModal open={folderRenameOpen} title="Edit Folder" description={activeFolderForMenu?.name ?? ''} onClose={() => setFolderRenameOpen(false)}>
        <form onSubmit={(event) => { event.preventDefault(); runModalAction(async () => { await renameFolder(event); toast('Folder updated') }, 'Couldn’t update folder') }} className="grid gap-5">
          <Field label="Name">
            <Input value={folderRenameValue} onChange={(event) => setFolderRenameValue(event.target.value)} required autoFocus />
          </Field>
          <FolderAppearanceFields name={folderRenameValue} color={folderRenameColor} iconUrl={folderRenameIconUrl} onColorChange={setFolderRenameColor} onIconChange={setFolderRenameIconUrl} />
          <ModalActions>
            <Button type="button" variant="secondary" onClick={() => setFolderRenameOpen(false)}>Cancel</Button>
            <Button loading={modalPending}>Save</Button>
          </ModalActions>
        </form>
      </DummyModal>

      {/* Delete folder */}
      <DummyModal open={folderDeleteOpen} title={`Delete “${activeFolderForMenu?.name ?? ''}”?`} description="Its subfolders are deleted too. Files inside move to the Recycle Bin, where you can restore them." onClose={() => setFolderDeleteOpen(false)}>
        <ModalActions>
          <Button variant="secondary" onClick={() => setFolderDeleteOpen(false)}>Cancel</Button>
          <Button variant="destructive" loading={modalPending} onClick={() => runModalAction(async () => { await deleteFolder(); toast('Folder deleted') }, 'Couldn’t delete folder')}>Delete Folder</Button>
        </ModalActions>
      </DummyModal>

      {/* Invite */}
      <DummyModal open={inviteOpen} title="Invite People" description={`Give someone access to ${inviteTargetType === 'file' ? `“${activeFile?.name ?? 'file'}”` : `“${activeFolderForMenu?.name ?? 'folder'}”`}.`} icon={<UserPlus />} onClose={() => setInviteOpen(false)}>
        <form onSubmit={sendInvite} className="grid gap-4">
          <Field label="Email">
            <Input type="email" value={inviteEmail} onChange={(event) => setInviteEmail(event.target.value)} placeholder="name@example.com" required autoFocus />
          </Field>
          <Field label="Permission">
            <SegmentedControl
              aria-label="Permission"
              value={inviteRole === 'editor' ? 'editor' : 'viewer'}
              onChange={setInviteRole}
              options={[{ value: 'viewer', label: 'Can view' }, { value: 'editor', label: 'Can edit' }]}
              className="w-full"
            />
          </Field>
          {inviteMessage ? <Banner tone={inviteMessage.startsWith('Invite saved') ? 'success' : 'danger'}>{inviteMessage}</Banner> : null}
          <ModalActions>
            <Button type="button" variant="secondary" onClick={() => setInviteOpen(false)}>{inviteMessage.startsWith('Invite saved') ? 'Done' : 'Cancel'}</Button>
            <Button loading={inviting}>{inviting ? 'Sending…' : 'Send Invite'}</Button>
          </ModalActions>
        </form>
      </DummyModal>

      {/* Quick Look */}
      <DummyModal
        open={previewOpen}
        title={activeFile?.name ?? 'Preview'}
        description={activeFile ? `${fileKindLabel[activeFile.kind] ?? 'File'} · ${activeFile.size}` : undefined}
        onClose={closePreview}
        className="sm:max-w-[min(95vw,1400px)]"
      >
        <div className="grid gap-3">
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="secondary" onClick={() => { downloadFile().catch(() => toast('Download failed', { tone: 'error' })) }}><Download className="h-4 w-4" />Download</Button>
          </div>
          <div className={cn('flex h-[68dvh] w-full items-center justify-center overflow-hidden rounded-xl sm:h-[74vh]', activePreviewKind === 'video' ? 'bg-black' : 'bg-fill-2')}>
            {previewLoading ? <div className="flex flex-col items-center gap-3 text-label-2"><Spinner className="h-6 w-6" /><span className="type-subhead">Loading preview…</span></div> : null}
            {previewError ? <EmptyState icon={<FileQuestion />} title="Preview unavailable" description={previewError} action={<Button size="sm" variant="secondary" onClick={() => { downloadFile().catch(() => toast('Download failed', { tone: 'error' })) }}><Download className="h-4 w-4" />Download Instead</Button>} /> : null}
            {!previewLoading && !previewError && activePreviewKind === 'image' && previewUrl ? <img src={previewUrl} alt={activeFile?.name ?? 'File preview'} className="animate-fade max-h-full max-w-full object-contain" onError={() => setPreviewError('Failed to load preview.')} /> : null}
            {!previewLoading && !previewError && activePreviewKind === 'video' && previewUrl ? <div className="shared-video-shell"><video ref={previewVideoRef} controls playsInline preload="metadata" onError={() => setPreviewError('Failed to load preview.')}><source src={previewUrl} type={activeFile?.mimeType} /></video></div> : null}
            {!previewLoading && !previewError && activePreviewKind === 'document' && previewUrl ? <iframe src={previewUrl} title={activeFile?.name ?? 'File preview'} className="h-full w-full border-0 bg-white" /> : null}
            {!previewLoading && !previewError && activePreviewKind === 'office' && previewUrl ? <iframe src={officeViewerUrl(previewUrl)} title={activeFile?.name ?? 'File preview'} className="h-full w-full border-0 bg-white" /> : null}
            {!previewLoading && !previewError && !activePreviewKind ? <EmptyState icon={<FileQuestion />} title="No preview for this file type" description="Download the file to open it on your device." action={<Button size="sm" onClick={() => { downloadFile().catch(() => toast('Download failed', { tone: 'error' })) }}><Download className="h-4 w-4" />Download</Button>} /> : null}
          </div>
        </div>
      </DummyModal>
    </>
  )
}
