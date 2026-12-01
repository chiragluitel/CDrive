import { Check, Folder, FolderInput, Link2, MoreHorizontal, Star } from 'lucide-react'
import { type MouseEvent, useState } from 'react'
import { AvatarStack } from '@/components/drive/AvatarStack'
import { FileIcon } from '@/components/drive/FileIcon'
import type { FileItem } from '@/data/drive-data'
import { apiFetch } from '@/lib/api'
import { cn } from '@/lib/utils'

const checkbox = 'h-4 w-4 shrink-0 cursor-pointer rounded accent-[var(--accent)]'

export function FileTable({ files, mode = 'default', selectedFileIds = new Set<string>(), allSelected = false, onFileContextMenu, onToggleFile, onToggleAll }: { files: FileItem[]; mode?: 'default' | 'shared' | 'recent' | 'starred' | 'archived'; selectedFileIds?: Set<string>; allSelected?: boolean; onFileContextMenu?: (event: MouseEvent<HTMLElement>, file: FileItem) => void; onToggleFile?: (file: FileItem) => void; onToggleAll?: () => void }) {
  const [copiedFileId, setCopiedFileId] = useState<string | null>(null)
  const someSelected = selectedFileIds.size > 0

  async function copyLink(event: MouseEvent<HTMLButtonElement>, file: FileItem) {
    event.stopPropagation()
    try {
      const data = await apiFetch<{ url: string | null }>(`/files/${file.id}/view-url`)
      if (data.url) {
        await navigator.clipboard.writeText(data.url)
        setCopiedFileId(file.id ?? null)
        setTimeout(() => setCopiedFileId(null), 2000)
      } else {
        const shareData = await apiFetch<{ url: string }>(`/files/${file.id}/share`, { method: 'POST' })
        await navigator.clipboard.writeText(shareData.url)
        setCopiedFileId(file.id ?? null)
        setTimeout(() => setCopiedFileId(null), 2000)
      }
    } catch { /* ignore */ }
  }

  const headCell = 'type-footnote h-9 whitespace-nowrap px-3 text-left font-medium text-label-2'
  const bodyCell = 'type-subhead whitespace-nowrap px-3 tabular-nums text-label-2'

  return (
    <div className="overflow-hidden rounded-2xl bg-surface shadow-card">
      {/* Phone list */}
      <div className="sm:hidden">
        {onToggleAll ? (
          <label className="type-subhead flex h-11 items-center justify-between gap-3 border-b border-separator px-4 text-label-2">
            <span>{someSelected ? `${selectedFileIds.size} selected` : `${files.length} file${files.length === 1 ? '' : 's'}`}</span>
            <span className="flex items-center gap-2 font-medium text-accent">
              Select All
              <input type="checkbox" className={checkbox} checked={allSelected} onChange={onToggleAll} />
            </span>
          </label>
        ) : null}
        <ul className="divide-y divide-separator">
          {files.map((file) => {
            const selected = selectedFileIds.has(file.id ?? '')
            const meta = mode === 'archived' ? file.location : mode === 'recent' ? file.openedDate : mode === 'starred' ? file.starredDate : file.date
            return (
              <li
                key={file.id ?? file.name}
                draggable
                onDragStart={(event) => { event.dataTransfer.setData('text/plain', file.id ?? ''); event.dataTransfer.effectAllowed = 'move' }}
                onClick={() => onToggleFile?.(file)}
                onContextMenu={(event) => onFileContextMenu?.(event, file)}
                className={cn('flex items-center gap-3 px-4 py-2.5 transition-colors duration-150 active:bg-fill-2', selected && 'bg-accent-tint')}
              >
                {onToggleFile ? <input type="checkbox" className={checkbox} checked={selected} onChange={() => onToggleFile?.(file)} onClick={(event) => event.stopPropagation()} aria-label={`Select ${file.name}`} /> : null}
                {mode === 'starred' ? <Star className="h-5 w-5 shrink-0 fill-cat-photo text-cat-photo" /> : <FileIcon kind={file.kind} className="h-9 w-9 rounded-[10px] p-2" />}
                <div className="min-w-0 flex-1">
                  <p className="type-subhead flex min-w-0 items-center gap-1.5 font-medium text-label" title={file.name}>
                    <span className="truncate">{file.name}</span>
                    {file.starred && mode !== 'starred' ? <Star className="h-3.5 w-3.5 shrink-0 fill-cat-photo text-cat-photo" aria-label="Starred" /> : null}
                  </p>
                  <p className="type-caption mt-0.5 flex min-w-0 items-center gap-1 text-label-2">
                    <span className="truncate">{meta}</span>
                    <span aria-hidden>·</span>
                    <span className="shrink-0 tabular-nums">{file.size}</span>
                    {file.folderName ? <><span aria-hidden>·</span><Folder className="h-3 w-3 shrink-0" /><span className="truncate">{file.folderName}</span></> : null}
                  </p>
                </div>
                <button className="-mr-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-label-2 active:bg-fill" onClick={(event) => { event.stopPropagation(); onFileContextMenu?.(event, file) }} aria-label={`Open ${file.name} menu`}>
                  <MoreHorizontal className="h-5 w-5" />
                </button>
              </li>
            )
          })}
        </ul>
      </div>

      {/* Desktop table */}
      <div className="hidden overflow-x-auto sm:block">
        <table className="w-full min-w-[760px] border-collapse">
          <thead>
            <tr className="border-b border-separator">
              <th className="h-9 w-11 pl-4 pr-1"><input type="checkbox" className={checkbox} checked={allSelected} onChange={onToggleAll} aria-label="Select all files" /></th>
              <th className={cn(headCell, 'pl-1')}>Name</th>
              {mode === 'default' ? <th className={headCell}>Folder</th> : null}
              {mode === 'shared' ? <th className={headCell}>Owner</th> : null}
              {mode === 'recent' ? <th className={headCell}>Date Added</th> : null}
              {mode === 'starred' ? <th className={headCell}>Starred On</th> : null}
              {mode === 'archived' ? <th className={headCell}>Archived</th> : null}
              {mode === 'archived' ? <th className={headCell}>Original Location</th> : <th className={headCell}>Date Modified</th>}
              <th className={headCell}>Size</th>
              <th className={headCell}>Stored In</th>
              <th className="w-px" />
            </tr>
          </thead>
          <tbody>
            {files.map((file) => {
              const selected = selectedFileIds.has(file.id ?? '')
              const copied = copiedFileId === file.id
              return (
                <tr
                  key={file.id ?? file.name}
                  draggable
                  onDragStart={(event) => { event.dataTransfer.setData('text/plain', file.id ?? ''); event.dataTransfer.effectAllowed = 'move' }}
                  onContextMenu={(event) => onFileContextMenu?.(event, file)}
                  onClick={() => onToggleFile?.(file)}
                  className={cn(
                    'group h-12 cursor-default border-b border-separator transition-colors duration-100 last:border-b-0',
                    selected ? 'bg-accent-tint' : 'hover:bg-fill-2',
                  )}
                >
                  <td className="w-11 pl-4 pr-1"><input type="checkbox" className={checkbox} checked={selected} onChange={() => onToggleFile?.(file)} onClick={(event) => event.stopPropagation()} aria-label={`Select ${file.name}`} /></td>
                  <td className="max-w-0 px-3 pl-1">
                    <span className="flex min-w-0 items-center gap-3">
                      {mode === 'starred' ? <Star className="h-5 w-5 shrink-0 fill-cat-photo text-cat-photo" /> : <FileIcon kind={file.kind} className="h-8 w-8 rounded-lg p-[7px]" />}
                      <span className="type-subhead min-w-0 truncate font-medium text-label" title={file.name}>{file.name}</span>
                      {file.starred && mode !== 'starred' ? <Star className="h-3.5 w-3.5 shrink-0 fill-cat-photo text-cat-photo" aria-label="Starred" /> : null}
                    </span>
                  </td>
                  {mode === 'default' ? (
                    <td className={bodyCell}>
                      {file.folderName ? (
                        <span className="inline-flex max-w-[11rem] items-center gap-1.5">
                          <Folder className="h-3.5 w-3.5 shrink-0 text-label-3" />
                          <span className="truncate">{file.folderName}</span>
                        </span>
                      ) : (
                        <span className="text-label-3">—</span>
                      )}
                    </td>
                  ) : null}
                  {mode === 'shared' ? <td className={bodyCell}>{file.owner}</td> : null}
                  {mode === 'recent' ? <td className={bodyCell}>{file.openedDate}</td> : null}
                  {mode === 'starred' ? <td className={bodyCell}>{file.starredDate}</td> : null}
                  {mode === 'archived' ? <td className={bodyCell}>{file.archivedDate}</td> : null}
                  <td className={bodyCell}>{mode === 'archived' ? file.location : file.date}</td>
                  <td className={bodyCell}>{file.size}</td>
                  <td className={cn(bodyCell, 'max-w-[14rem]')}>
                    <span className="flex min-w-0 items-center gap-2">
                      <AvatarStack count={file.shared} />
                      <span className="truncate">{file.access}</span>
                    </span>
                  </td>
                  <td className="whitespace-nowrap pl-2 pr-3 text-right">
                    <div className="flex items-center justify-end gap-0.5">
                      <div className={cn('flex gap-0.5 transition-opacity duration-150', copied ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100')}>
                        <button
                          type="button"
                          title="Copy Link"
                          aria-label={`Copy link to ${file.name}`}
                          onClick={(event) => copyLink(event, file)}
                          className={cn(
                            'pressable inline-flex h-7 items-center gap-1 rounded-md px-2 text-[0.75rem] font-medium',
                            copied ? 'bg-success-tint text-success' : 'text-label-2 hover:bg-fill hover:text-label',
                          )}
                        >
                          {copied ? <Check className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
                          {copied ? 'Copied' : 'Copy Link'}
                        </button>
                        <button
                          type="button"
                          title="Move File"
                          aria-label={`Move ${file.name}`}
                          onClick={(event) => {
                            event.stopPropagation()
                            window.dispatchEvent(new CustomEvent('chiragdrive:open-move-modal', { detail: file }))
                          }}
                          className="pressable inline-flex h-7 items-center gap-1 rounded-md px-2 text-[0.75rem] font-medium text-label-2 hover:bg-fill hover:text-label"
                        >
                          <FolderInput className="h-3.5 w-3.5" />
                          Move
                        </button>
                      </div>
                      <button type="button" className="pressable flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-label-2 hover:bg-fill hover:text-label" onClick={(event) => { event.stopPropagation(); onFileContextMenu?.(event, file) }} aria-label={`Open ${file.name} menu`}>
                        <MoreHorizontal className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
