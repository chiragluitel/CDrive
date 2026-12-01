import { Copy, PencilLine, Scissors, Trash2, UserPlus } from 'lucide-react'
import { ContextMenuHeader, ContextMenuItem, ContextMenuSeparator, ContextMenuShell } from '@/components/drive/FileContextMenu'
import { FolderVisual } from '@/components/drive/FolderVisual'
import type { FolderItem } from '@/data/drive-data'

type Props = {
  x: number
  y: number
  folder: FolderItem | null
  onClose: () => void
  onCut: () => void
  onRename: () => void
  onInvite: () => void
  onCopyLink: () => void
  onDelete: () => void
}

const cutShortcut = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌃X' : 'Ctrl+X'

export function FolderContextMenu({ x, y, folder, onClose, onCut, onRename, onInvite, onCopyLink, onDelete }: Props) {
  if (!folder) return null

  return (
    <ContextMenuShell x={x} y={y} estimatedHeight={260} label="folder menu" onClose={onClose}>
      <ContextMenuHeader icon={<FolderVisual folder={folder} className="h-8 w-8" />} title={folder.name} subtitle={folder.updated} />
      <ContextMenuSeparator />
      <ContextMenuItem icon={PencilLine} label="Rename…" onClick={onRename} />
      <ContextMenuItem icon={Scissors} label="Cut" onClick={onCut} shortcut={cutShortcut} />
      <ContextMenuItem icon={Copy} label="Copy Link" onClick={onCopyLink} />
      <ContextMenuItem icon={UserPlus} label="Invite People…" onClick={onInvite} />
      <ContextMenuSeparator />
      <ContextMenuItem icon={Trash2} label="Delete Folder…" onClick={onDelete} danger />
    </ContextMenuShell>
  )
}
