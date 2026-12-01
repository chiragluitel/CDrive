import type { FileItem } from '@/data/drive-data'
import { API_URL, apiFetch, formatBytes, formatDate } from '@/lib/api'
import { getAccessToken } from '@/lib/auth'

export type BackendFile = {
  id: string
  name: string
  mimeType: string
  sizeBytes: string
  createdAt: string
  starredAt?: string | null
  archivedAt?: string | null
  folderId?: string | null
  connectedAccount?: { email: string; provider: string }
  folder?: { id: string; name: string } | null
}

export function mimeToKind(mimeType: string): FileItem['kind'] {
  if (mimeType.startsWith('image/')) return 'image'
  if (mimeType.startsWith('video/')) return 'video'
  if (mimeType.includes('pdf')) return 'pdf'
  return 'doc'
}

export function providerLabel(provider: string | undefined) {
  if (provider === 's3') return 'S3 Storage'
  return 'Google Drive'
}

export function mapFile(file: BackendFile): FileItem {
  return {
    id: file.id,
    name: file.name,
    mimeType: file.mimeType,
    sizeBytes: file.sizeBytes,
    createdAt: file.createdAt,
    accountEmail: file.connectedAccount?.email,
    accountProvider: providerLabel(file.connectedAccount?.provider),
    provider: file.connectedAccount?.provider,
    date: formatDate(file.createdAt),
    size: formatBytes(file.sizeBytes),
    access: file.connectedAccount?.email ?? providerLabel(file.connectedAccount?.provider),
    kind: mimeToKind(file.mimeType),
    shared: 1,
    folderId: file.folderId,
    folderName: file.folder?.name,
    location: file.folder?.name ?? 'All Files',
    starred: Boolean(file.starredAt),
    starredDate: file.starredAt ? formatDate(file.starredAt) : undefined,
    archivedDate: file.archivedAt ? formatDate(file.archivedAt) : undefined,
    openedDate: formatDate(file.createdAt),
  }
}

/** Star/unstar or archive/unarchive a file (app-side only). */
export function updateFileFlags(fileId: string, flags: { starred?: boolean; archived?: boolean }) {
  return apiFetch<{ file: BackendFile }>(`/files/${fileId}`, { method: 'PATCH', body: JSON.stringify(flags) })
}

/** Streams a file through the backend and saves it with its original name. */
export async function downloadFileById(fileId: string, fileName: string) {
  const response = await fetch(`${API_URL}/files/${fileId}/download`, { headers: { Authorization: `Bearer ${getAccessToken()}` } })
  if (!response.ok) throw new Error('Download failed')
  const blob = await response.blob()
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  URL.revokeObjectURL(url)
}
