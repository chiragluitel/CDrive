import { MoreHorizontal } from 'lucide-react'
import { type MouseEvent, useState } from 'react'
import { cn } from '@/lib/utils'
import type { FolderItem } from '@/data/drive-data'
import { FolderVisual } from '@/components/drive/FolderVisual'

export type FolderSizeScale = 'xs' | 'sm' | 'md' | 'lg'

const scaleConfig: Record<FolderSizeScale, {
  grid: string
  card: string
  icon: string
  title: string
  sub: string
}> = {
  xs: {
    grid: 'grid-cols-3 sm:grid-cols-5 xl:grid-cols-8 gap-2',
    card: 'px-2 pb-2.5 pt-3',
    icon: 'h-8 w-8',
    title: 'type-footnote mt-2 font-medium',
    sub: 'hidden',
  },
  sm: {
    grid: 'grid-cols-2 sm:grid-cols-4 xl:grid-cols-6 gap-2.5',
    card: 'px-3 pb-3 pt-4',
    icon: 'h-10 w-10',
    title: 'type-subhead mt-2.5 font-medium',
    sub: 'type-caption mt-0.5',
  },
  md: {
    grid: 'grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3 sm:gap-4',
    card: 'px-4 pb-4 pt-6',
    icon: 'h-14 w-14',
    title: 'type-subhead mt-3 font-semibold',
    sub: 'type-caption mt-0.5',
  },
  lg: {
    grid: 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4',
    card: 'px-5 pb-5 pt-8',
    icon: 'h-20 w-20',
    title: 'type-headline mt-4',
    sub: 'type-footnote mt-1',
  },
}

export function FolderGrid({
  items,
  mobileTwoColumns = false,
  sizeScale = 'md',
  onFolderMenu,
  onFolderOpen,
  onDropItem,
}: {
  items: FolderItem[]
  mobileTwoColumns?: boolean
  sizeScale?: FolderSizeScale
  onFolderMenu?: (event: MouseEvent<HTMLElement>, folder: FolderItem) => void
  onFolderOpen?: (folder: FolderItem) => void
  onDropItem?: (fileId: string, folderId: string) => void
}) {
  const cfg = scaleConfig[sizeScale]
  const [dropTarget, setDropTarget] = useState<string | null>(null)

  return (
    <div className={cn('grid', cfg.grid, mobileTwoColumns && sizeScale === 'md' && 'grid-cols-2')}>
      {items.map((folder) => {
        const key = folder.id || folder.name
        const isDropTarget = dropTarget === key
        return (
          <div
            key={key}
            role="button"
            tabIndex={0}
            aria-label={`Open folder ${folder.name}`}
            onClick={() => onFolderOpen?.(folder)}
            onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onFolderOpen?.(folder) } }}
            onContextMenu={(event) => onFolderMenu?.(event, folder)}
            onDragOver={(event) => { event.preventDefault(); event.dataTransfer.dropEffect = 'move' }}
            onDragEnter={() => setDropTarget(key)}
            onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setDropTarget((current) => (current === key ? null : current)) }}
            onDrop={(event) => {
              event.preventDefault()
              setDropTarget(null)
              const fileId = event.dataTransfer.getData('text/plain')
              if (fileId && folder.id) onDropItem?.(fileId, folder.id)
            }}
            className={cn(
              'pressable group relative flex min-w-0 select-none flex-col items-center rounded-2xl bg-surface text-center shadow-card outline-none hover:shadow-raised focus-visible:ring-2 focus-visible:ring-accent',
              isDropTarget && 'bg-accent-tint ring-2 ring-accent',
              cfg.card,
            )}
          >
            <button
              type="button"
              className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full text-label-2 transition-opacity duration-150 hover:bg-fill focus-visible:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
              onClick={(event) => { event.stopPropagation(); onFolderMenu?.(event, folder) }}
              aria-label={`Open ${folder.name} menu`}
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>
            <FolderVisual folder={folder} className={cn('transition-transform duration-300 ease-apple group-hover:scale-[1.04]', isDropTarget && 'scale-110', cfg.icon)} />
            <p className={cn('line-clamp-2 w-full break-words text-label', cfg.title)} title={folder.name}>{folder.name}</p>
            <p className={cn('w-full truncate text-label-2', cfg.sub)}>{folder.updated}</p>
          </div>
        )
      })}
    </div>
  )
}
