import type { ElementType, ReactNode } from 'react'
import { Archive, ArchiveRestore, Copy, Download, Eye, Folder, FolderInput, FolderOpen, Info, Link2, PencilLine, Star, StarOff, Trash2, UserPlus } from 'lucide-react'
import { FileIcon, fileKindLabel } from '@/components/drive/FileIcon'
import type { FileItem } from '@/data/drive-data'
import { cn } from '@/lib/utils'

/** Every action is optional: an item only appears when its handler is passed. */
type Props = {
  x: number
  y: number
  file: FileItem | null
  onClose: () => void
  onView?: () => void
  onDownload?: () => void
  onShowInFolder?: () => void
  onRename?: () => void
  onMove?: () => void
  onDetails?: () => void
  onShare?: () => void
  onCopyLink?: () => void
  onInvite?: () => void
  onToggleStar?: () => void
  onArchive?: () => void
  onUnarchive?: () => void
  onDelete?: () => void
}

const MENU_WIDTH = 240

/**
 * macOS-style context menu surface. Anchored at the pointer on desktop
 * (scales out from that corner), a bottom action sheet on phones.
 */
export function ContextMenuShell({ x, y, estimatedHeight, label, onClose, children }: { x: number; y: number; estimatedHeight: number; label: string; onClose: () => void; children: ReactNode }) {
  const desktop = window.innerWidth >= 640
  const safeX = Math.max(12, Math.min(x, window.innerWidth - MENU_WIDTH - 12))
  const safeY = Math.max(12, Math.min(y, window.innerHeight - estimatedHeight - 12))
  const originX = x > safeX ? 'right' : 'left'
  const originY = y > safeY ? 'bottom' : 'top'

  return (
    <>
      <button
        className={cn('fixed inset-0 z-40 cursor-default', !desktop && 'animate-fade bg-scrim')}
        aria-label={`Close ${label}`}
        onClick={onClose}
        onContextMenu={(event) => { event.preventDefault(); onClose() }}
      />
      <div
        role="menu"
        aria-label={label}
        className={cn(
          'material-thick fixed z-50 overflow-hidden shadow-float',
          desktop ? 'animate-popover rounded-xl p-1' : 'animate-sheet rounded-2xl p-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))]',
        )}
        style={
          desktop
            ? { left: safeX, top: safeY, width: MENU_WIDTH, transformOrigin: `${originY} ${originX}` }
            : { insetInline: '0.75rem', bottom: '0.75rem', position: 'fixed' }
        }
      >
        {children}
      </div>
    </>
  )
}

export function ContextMenuItem({ icon: Icon, label, onClick, danger = false, accent = false, shortcut }: { icon: ElementType; label: string; onClick: () => void; danger?: boolean; accent?: boolean; shortcut?: string }) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className={cn(
        'group flex h-11 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-[0.9375rem] outline-none transition-colors duration-75 sm:h-7 sm:rounded-md sm:px-2 sm:text-[0.8125rem]',
        danger
          ? 'text-danger hover:bg-danger hover:text-white focus-visible:bg-danger focus-visible:text-white'
          : 'text-label hover:bg-accent hover:text-on-accent focus-visible:bg-accent focus-visible:text-on-accent',
      )}
    >
      <Icon className={cn('h-[18px] w-[18px] shrink-0 sm:h-4 sm:w-4', danger ? '' : accent ? 'text-accent group-hover:text-on-accent' : 'text-label-2 group-hover:text-on-accent group-focus-visible:text-on-accent')} />
      <span className="flex-1 truncate">{label}</span>
      {shortcut ? <span className="type-caption hidden text-label-3 group-hover:text-on-accent/75 sm:inline">{shortcut}</span> : null}
    </button>
  )
}

export function ContextMenuSeparator() {
  return <div role="separator" className="mx-2 my-1 h-px bg-separator" />
}

/** Small identity header at the top of a menu. */
export function ContextMenuHeader({ icon, title, subtitle }: { icon: ReactNode; title: string; subtitle?: ReactNode }) {
  return (
    <div className="flex items-center gap-2.5 px-2 pb-2 pt-1.5">
      {icon}
      <div className="min-w-0 flex-1">
        <p className="type-subhead truncate font-semibold text-label" title={title}>{title}</p>
        {subtitle ? <p className="type-caption truncate text-label-2">{subtitle}</p> : null}
      </div>
    </div>
  )
}

export function FileContextMenu({ x, y, file, onClose, onView, onDownload, onShowInFolder, onRename, onMove, onDetails, onShare, onCopyLink, onInvite, onToggleStar, onArchive, onUnarchive, onDelete }: Props) {
  if (!file) return null

  const kindLabel = fileKindLabel[file.kind] ?? 'File'
  // Build groups from the handlers that were passed, so separators never double up.
  const groups = [
    [
      onView && <ContextMenuItem key="view" icon={Eye} label="Quick Look" onClick={onView} />,
      onDownload && <ContextMenuItem key="download" icon={Download} label="Download" onClick={onDownload} />,
      onShowInFolder && <ContextMenuItem key="show" icon={FolderOpen} label="Show in Folder" onClick={onShowInFolder} />,
      onDetails && <ContextMenuItem key="info" icon={Info} label="Get Info" onClick={onDetails} />,
    ],
    [
      onRename && <ContextMenuItem key="rename" icon={PencilLine} label="Rename…" onClick={onRename} />,
      onMove && <ContextMenuItem key="move" icon={FolderInput} label="Move to…" onClick={onMove} />,
      onToggleStar && <ContextMenuItem key="star" icon={file.starred ? StarOff : Star} label={file.starred ? 'Remove from Starred' : 'Add to Starred'} onClick={onToggleStar} />,
      onArchive && <ContextMenuItem key="archive" icon={Archive} label="Archive" onClick={onArchive} />,
      onUnarchive && <ContextMenuItem key="unarchive" icon={ArchiveRestore} label="Unarchive" onClick={onUnarchive} />,
    ],
    [
      onShare && <ContextMenuItem key="share" icon={Link2} label="Share Link…" onClick={onShare} />,
      onCopyLink && <ContextMenuItem key="copy" icon={Copy} label="Copy Link" onClick={onCopyLink} />,
      onInvite && <ContextMenuItem key="invite" icon={UserPlus} label="Invite People…" onClick={onInvite} />,
    ],
    [onDelete && <ContextMenuItem key="delete" icon={Trash2} label="Move to Recycle Bin" onClick={onDelete} danger />],
  ].map((group) => group.filter(Boolean)).filter((group) => group.length > 0)
  const itemCount = groups.reduce((sum, group) => sum + group.length, 0)

  return (
    <ContextMenuShell x={x} y={y} estimatedHeight={72 + itemCount * 30 + groups.length * 9} label="file menu" onClose={onClose}>
      <ContextMenuHeader
        icon={<FileIcon kind={file.kind} className="h-8 w-8 rounded-lg p-[7px]" />}
        title={file.name}
        subtitle={
          <span className="inline-flex min-w-0 items-center gap-1">
            {kindLabel} · {file.size}
            {file.folderName ? <><span>·</span><Folder className="h-3 w-3 shrink-0" /><span className="truncate">{file.folderName}</span></> : null}
          </span>
        }
      />
      {groups.map((group, index) => (
        <div key={index}>
          <ContextMenuSeparator />
          {group}
        </div>
      ))}
    </ContextMenuShell>
  )
}
