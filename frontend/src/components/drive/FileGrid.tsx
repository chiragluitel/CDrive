import { MoreHorizontal } from 'lucide-react'
import type { MouseEvent } from 'react'
import { FileIcon } from '@/components/drive/FileIcon'
import type { FileItem } from '@/data/drive-data'
import { cn } from '@/lib/utils'

export type FileSizeScale = 'xs' | 'sm' | 'md' | 'lg'

const scaleConfig: Record<FileSizeScale, {
  grid: string
  card: string
  icon: string
  title: string
  meta: string
}> = {
  xs: {
    grid: 'grid-cols-3 sm:grid-cols-5 xl:grid-cols-8 gap-2',
    card: 'px-2 pb-2.5 pt-3',
    icon: 'h-9 w-9 rounded-[10px] p-2',
    title: 'type-caption mt-2 font-medium',
    meta: 'hidden',
  },
  sm: {
    grid: 'grid-cols-2 sm:grid-cols-4 xl:grid-cols-6 gap-2.5',
    card: 'px-3 pb-3 pt-4',
    icon: 'h-11 w-11 rounded-xl p-2.5',
    title: 'type-footnote mt-2.5 font-medium',
    meta: 'type-caption mt-0.5',
  },
  md: {
    grid: 'grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3 sm:gap-4',
    card: 'px-4 pb-4 pt-6',
    icon: 'h-14 w-14 rounded-2xl p-3.5',
    title: 'type-subhead mt-3 font-medium',
    meta: 'type-caption mt-1',
  },
  lg: {
    grid: 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4',
    card: 'px-5 pb-5 pt-8',
    icon: 'h-20 w-20 rounded-[22px] p-5',
    title: 'type-headline mt-4',
    meta: 'type-footnote mt-1',
  },
}

export function FileGrid({
  files,
  selectedFileIds = new Set<string>(),
  sizeScale = 'md',
  onFileContextMenu,
  onToggleFile
}: {
  files: FileItem[]
  selectedFileIds?: Set<string>
  sizeScale?: FileSizeScale
  onFileContextMenu?: (event: MouseEvent<HTMLElement>, file: FileItem) => void
  onToggleFile?: (file: FileItem) => void
}) {
  const cfg = scaleConfig[sizeScale]
  return (
    <div className={cn('grid', cfg.grid)}>
      {files.map((file) => {
        const selected = selectedFileIds.has(file.id ?? '')
        return (
          <div
            key={file.id ?? file.name}
            draggable
            onDragStart={(event) => { event.dataTransfer.setData('text/plain', file.id ?? ''); event.dataTransfer.effectAllowed = 'move' }}
            onClick={() => onToggleFile?.(file)}
            onContextMenu={(event) => onFileContextMenu?.(event, file)}
            className={cn(
              'pressable group relative flex min-w-0 select-none flex-col items-center rounded-2xl text-center shadow-card',
              selected ? 'bg-accent-tint ring-2 ring-accent' : 'bg-surface hover:shadow-raised',
              cfg.card,
            )}
          >
            <input
              type="checkbox"
              aria-label={`Select ${file.name}`}
              className={cn('absolute left-2.5 top-2.5 h-4 w-4 cursor-pointer rounded accent-[var(--accent)] transition-opacity duration-150 focus-visible:opacity-100', selected ? 'opacity-100' : 'sm:opacity-0 sm:group-hover:opacity-100')}
              checked={selected}
              onChange={() => onToggleFile?.(file)}
              onClick={(event) => event.stopPropagation()}
            />
            <button
              type="button"
              className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full text-label-2 transition-opacity duration-150 hover:bg-fill focus-visible:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
              onClick={(event) => { event.stopPropagation(); onFileContextMenu?.(event, file) }}
              aria-label={`Open ${file.name} menu`}
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>

            <FileIcon kind={file.kind} className={cn('transition-transform duration-300 ease-apple group-hover:scale-[1.04]', cfg.icon)} />

            <p className={cn('line-clamp-2 w-full break-words text-label', cfg.title)} title={file.name}>{file.name}</p>
            <p className={cn('w-full truncate tabular-nums text-label-2', cfg.meta)}>{file.size} · {file.date}</p>
            <p className={cn('w-full truncate text-label-3', cfg.meta)} title={file.access}>{file.access}</p>
          </div>
        )
      })}
    </div>
  )
}
