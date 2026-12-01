import { File, FileText, Film, Image } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { FileItem } from '@/data/drive-data'

const kindStyle: Record<FileItem['kind'], { icon: typeof File; className: string }> = {
  image: { icon: Image, className: 'bg-cat-photo/15 text-cat-photo' },
  video: { icon: Film, className: 'bg-cat-video/15 text-cat-video' },
  pdf: { icon: FileText, className: 'bg-danger-tint text-danger' },
  doc: { icon: File, className: 'bg-cat-doc/15 text-cat-doc' },
}

export const fileKindLabel: Record<FileItem['kind'], string> = {
  image: 'Image',
  video: 'Video',
  pdf: 'PDF',
  doc: 'Document',
}

/** Tinted document tile. Pass sizing (h-/w-/p-/rounded-) through className. */
export function FileIcon({ kind, className }: { kind: FileItem['kind']; className?: string }) {
  const { icon: Icon, className: tone } = kindStyle[kind] ?? kindStyle.doc
  return <Icon aria-hidden className={cn('h-4 w-4 shrink-0 rounded-[5px] p-[3px]', tone, className)} strokeWidth={2} />
}
