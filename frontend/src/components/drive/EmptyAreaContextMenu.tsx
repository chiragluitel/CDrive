import { ClipboardPaste, FolderPlus, Upload } from 'lucide-react'
import { ContextMenuItem, ContextMenuSeparator, ContextMenuShell } from '@/components/drive/FileContextMenu'

type Props = {
  x: number
  y: number
  open: boolean
  canPasteFolder?: boolean
  onClose: () => void
  onUpload: () => void
  onCreateFolder: () => void
  onPasteFolder?: () => void
}

export function EmptyAreaContextMenu({ x, y, open, canPasteFolder = false, onClose, onUpload, onCreateFolder, onPasteFolder }: Props) {
  if (!open) return null

  return (
    <ContextMenuShell x={x} y={y} estimatedHeight={120} label="menu" onClose={onClose}>
      <ContextMenuItem icon={Upload} label="Upload Files…" onClick={onUpload} accent />
      <ContextMenuItem icon={FolderPlus} label="New Folder…" onClick={onCreateFolder} />
      {canPasteFolder && onPasteFolder ? (
        <>
          <ContextMenuSeparator />
          <ContextMenuItem icon={ClipboardPaste} label="Paste Folder Here" onClick={onPasteFolder} />
        </>
      ) : null}
    </ContextMenuShell>
  )
}
