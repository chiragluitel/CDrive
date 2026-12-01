import {
  Archive,
  BookOpen,
  Box,
  Briefcase,
  Calendar,
  ChartColumn,
  Clock,
  Cloud,
  CloudDownload,
  CloudUpload,
  Code,
  Database,
  File as FileGeneric,
  FileArchive,
  FileCode,
  FileImage,
  FileMusic,
  FileText,
  FileVideo,
  Files,
  Film,
  Folder,
  FolderOpen,
  Folders,
  GraduationCap,
  HardDrive,
  Headphones,
  Heart,
  Image,
  Images,
  Lock,
  Music,
  Notebook,
  Package,
  Receipt,
  Rocket,
  Server,
  Share2,
  Shield,
  Sparkles,
  Star,
  Terminal,
  UserCheck,
  Users,
  Video,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { FolderItem } from '@/data/drive-data'

const legacyColorMap: Record<string, string> = {
  'text-blue-500': '#3b82f6',
  'text-lime-500': '#84cc16',
  'text-cyan-400': '#22d3ee',
  'text-yellow-400': '#facc15',
  'text-orange-500': '#f97316',
}

// Folder icons are stored in the database as "https://api.iconify.design/lucide:<name>.svg"
// (the backend validates that format). They are drawn locally from lucide-react, so nothing
// is fetched from a third-party server at runtime.
const ICON_BASE = 'https://api.iconify.design/lucide:'
const iconUrl = (name: string) => `${ICON_BASE}${name}.svg`

export const defaultFolderColor = '#3b82f6'
export const defaultFolderIconUrl = iconUrl('folder')

const iconDefinitions: { label: string; name: string; icon: LucideIcon }[] = [
  { label: 'Folder', name: 'folder', icon: Folder },
  { label: 'Folder Open', name: 'folder-open', icon: FolderOpen },
  { label: 'Folders', name: 'folders', icon: Folders },
  { label: 'Files', name: 'files', icon: Files },
  { label: 'File Text', name: 'file-text', icon: FileText },
  { label: 'File Image', name: 'file-image', icon: FileImage },
  { label: 'File Video', name: 'file-video', icon: FileVideo },
  { label: 'File Music', name: 'file-music', icon: FileMusic },
  { label: 'File Code', name: 'file-code', icon: FileCode },
  { label: 'File Archive', name: 'file-archive', icon: FileArchive },
  { label: 'Briefcase', name: 'briefcase', icon: Briefcase },
  { label: 'Archive', name: 'archive', icon: Archive },
  { label: 'Cloud', name: 'cloud', icon: Cloud },
  { label: 'Cloud Upload', name: 'cloud-upload', icon: CloudUpload },
  { label: 'Cloud Download', name: 'cloud-download', icon: CloudDownload },
  { label: 'Hard Drive', name: 'hard-drive', icon: HardDrive },
  { label: 'Database', name: 'database', icon: Database },
  { label: 'Server', name: 'server', icon: Server },
  { label: 'Image', name: 'image', icon: Image },
  { label: 'Images', name: 'images', icon: Images },
  { label: 'Video', name: 'video', icon: Video },
  { label: 'Film', name: 'film', icon: Film },
  { label: 'Music', name: 'music', icon: Music },
  { label: 'Headphones', name: 'headphones', icon: Headphones },
  { label: 'Code', name: 'code', icon: Code },
  { label: 'Terminal', name: 'terminal', icon: Terminal },
  { label: 'Package', name: 'package', icon: Package },
  { label: 'Box', name: 'box', icon: Box },
  { label: 'Book Open', name: 'book-open', icon: BookOpen },
  { label: 'Notebook', name: 'notebook', icon: Notebook },
  { label: 'Graduation Cap', name: 'graduation-cap', icon: GraduationCap },
  { label: 'Receipt', name: 'receipt', icon: Receipt },
  { label: 'Wallet', name: 'wallet', icon: Wallet },
  { label: 'Chart', name: 'chart-column', icon: ChartColumn },
  { label: 'Calendar', name: 'calendar', icon: Calendar },
  { label: 'Clock', name: 'clock', icon: Clock },
  { label: 'Users', name: 'users', icon: Users },
  { label: 'User Check', name: 'user-check', icon: UserCheck },
  { label: 'Share', name: 'share-2', icon: Share2 },
  { label: 'Lock', name: 'lock', icon: Lock },
  { label: 'Shield', name: 'shield', icon: Shield },
  { label: 'Star', name: 'star', icon: Star },
  { label: 'Heart', name: 'heart', icon: Heart },
  { label: 'Rocket', name: 'rocket', icon: Rocket },
  { label: 'Sparkles', name: 'sparkles', icon: Sparkles },
]

export const folderIconOptions = iconDefinitions.map(({ label, name }) => ({ label, url: iconUrl(name) }))

const iconsByUrl = new Map(iconDefinitions.map(({ name, icon }) => [iconUrl(name), icon]))

/** Resolves a stored icon URL to its local icon (unknown values fall back to a plain file/folder). */
export function resolveFolderIcon(url?: string | null): LucideIcon {
  if (!url) return Folder
  return iconsByUrl.get(url.split('?')[0]) ?? (url.startsWith(ICON_BASE) ? FileGeneric : Folder)
}

export const folderColorOptions = ['#3b82f6', '#84cc16', '#22d3ee', '#facc15', '#f97316', '#ef4444', '#a855f7', '#14b8a6']

export function normalizeFolderColor(color?: string | null) {
  if (color?.startsWith('#')) return color
  return legacyColorMap[color ?? ''] ?? defaultFolderColor
}

/** A stored folder icon drawn in the given colour. */
export function FolderIconGlyph({ url, color, className }: { url?: string | null; color: string; className?: string }) {
  const Icon = resolveFolderIcon(url)
  return <Icon className={className} style={{ color }} strokeWidth={1.75} aria-hidden />
}

export function FolderVisual({ folder, className, iconClassName }: { folder: Pick<FolderItem, 'color' | 'iconUrl'>; className?: string; iconClassName?: string }) {
  const color = normalizeFolderColor(folder.color)
  return (
    <span className={cn('inline-flex items-center justify-center', className)}>
      <FolderIconGlyph url={folder.iconUrl || defaultFolderIconUrl} color={color} className={cn('h-full w-full', iconClassName)} />
    </span>
  )
}
