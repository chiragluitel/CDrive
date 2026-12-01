import { useEffect, useMemo, useState } from 'react'
import {
  Archive,
  ArrowRightLeft,
  Star,
  Download,
  FileText,
  Folder,
  History,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Banner, EmptyState, Skeleton } from '@/components/ui/feedback'
import { PageHeader } from '@/components/drive/PageHeader'
import { apiFetch } from '@/lib/api'
import { cn } from '@/lib/utils'

type AuditLog = {
  id: string
  action: string
  entityType: string
  entityId: string | null
  metadata: string | any | null
  createdAt: string
}

const timeFormat = new Intl.DateTimeFormat('en', { timeStyle: 'short' })
const dayFormat = new Intl.DateTimeFormat('en', { weekday: 'long', month: 'long', day: 'numeric' })
const dayWithYearFormat = new Intl.DateTimeFormat('en', { month: 'long', day: 'numeric', year: 'numeric' })

function dayLabel(date: Date) {
  const today = new Date()
  const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const diffDays = Math.round((startOf(today) - startOf(date)) / 86_400_000)
  if (diffDays === 0) return 'Today'
  if (diffDays === 1) return 'Yesterday'
  return date.getFullYear() === today.getFullYear() ? dayFormat.format(date) : dayWithYearFormat.format(date)
}

/** "FILE_UPLOAD" → "File upload" */
function humanizeAction(action: string) {
  const text = action.replace(/_/g, ' ').toLowerCase()
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export function ActivityLogPage() {
  const [logs, setLogs] = useState<AuditLog[]>([])
  const [loading, setLoading] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState('')

  async function loadLogs() {
    setLoading(true)
    setError('')
    try {
      const data = await apiFetch<{ logs: AuditLog[] }>('/audit-logs')
      setLogs(data.logs)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load activity logs')
    } finally {
      setLoading(false)
      setLoaded(true)
    }
  }

  useEffect(() => {
    loadLogs().catch(() => undefined)
  }, [])

  function getActionBadge(action: string) {
    const act = action.toUpperCase()
    if (act.includes('CREATE') || act.includes('UPLOAD')) return { tone: 'bg-success-tint text-success', icon: Plus }
    if (act.includes('DELETE') || act.includes('PERMANENT') || act.includes('TRASH')) return { tone: 'bg-danger-tint text-danger', icon: Trash2 }
    if (act.includes('RESTORE')) return { tone: 'bg-warning-tint text-warning', icon: RotateCcw }
    if (act.includes('SYNC')) return { tone: 'bg-warning-tint text-warning', icon: RefreshCw }
    if (act.includes('MOVE')) return { tone: 'bg-accent-tint text-accent', icon: ArrowRightLeft }
    if (act.includes('DOWNLOAD')) return { tone: 'bg-accent-tint text-accent', icon: Download }
    if (act.includes('STAR')) return { tone: 'bg-warning-tint text-warning', icon: Star }
    if (act.includes('ARCHIVE')) return { tone: 'bg-fill text-label-2', icon: Archive }
    return { tone: 'bg-fill text-label-2', icon: History }
  }

  function renderMetadata(metadata: any) {
    if (!metadata) return null
    let parsed = metadata
    if (typeof metadata === 'string') {
      try {
        parsed = JSON.parse(metadata)
      } catch {
        return <span>{metadata}</span>
      }
    }

    if (typeof parsed !== 'object') {
      return <span>{String(parsed)}</span>
    }

    const parts: string[] = []
    if (parsed.name) parts.push(parsed.name)
    if (parsed.fileName) parts.push(parsed.fileName)
    if (parsed.folderName) parts.push(`in ${parsed.folderName}`)
    if (parsed.count !== undefined) parts.push(`${parsed.count} ${Number(parsed.count) === 1 ? 'item' : 'items'}`)
    if (parsed.sizeBytes !== undefined) {
      const bytes = Number(parsed.sizeBytes)
      parts.push(formatBytes(bytes))
    }

    if (parts.length > 0) {
      return <span>{parts.join(' · ')}</span>
    }

    return <span className="font-mono text-[0.6875rem]">{JSON.stringify(parsed)}</span>
  }

  function formatBytes(bytes: number) {
    if (bytes === 0) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  const groups = useMemo(() => {
    const result: { label: string; items: AuditLog[] }[] = []
    for (const log of logs) {
      const label = dayLabel(new Date(log.createdAt))
      const last = result[result.length - 1]
      if (last && last.label === label) last.items.push(log)
      else result.push({ label, items: [log] })
    }
    return result
  }, [logs])

  return (
    <>
      <PageHeader
        title="Activity Log"
        description="Everything that’s happened in your ChiragDrive workspace, newest first."
        actions={
          <Button variant="secondary" onClick={() => loadLogs().catch(() => undefined)} disabled={loading}>
            <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />Refresh
          </Button>
        }
      />

      {error ? <Banner tone="danger" className="mt-6" onDismiss={() => setError('')}>{error}</Banner> : null}

      {!loaded ? (
        <Card className="mt-8 p-2">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="flex items-center gap-3 px-3 py-3">
              <Skeleton className="h-8 w-8 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3.5 w-1/4" />
                <Skeleton className="h-3 w-2/5" />
              </div>
              <Skeleton className="h-3 w-12" />
            </div>
          ))}
        </Card>
      ) : logs.length === 0 ? (
        <Card className="mt-8">
          <EmptyState icon={<History />} title="No activity yet" description="Uploads, moves, shares and deletions will show up here as they happen." />
        </Card>
      ) : (
        <div className="mt-8 space-y-8">
          {groups.map((group) => (
            <section key={group.label} className="animate-rise">
              <h2 className="type-headline mb-2 px-1 text-label">{group.label}</h2>
              <Card className="px-2 py-1.5">
                <ol>
                  {group.items.map((log, index) => {
                    const badge = getActionBadge(log.action)
                    const EntityIcon = log.entityType === 'folder' ? Folder : FileText
                    const isLast = index === group.items.length - 1
                    return (
                      <li key={log.id} className="relative flex gap-3 rounded-xl px-2.5 py-2.5 transition-colors hover:bg-fill-2">
                        {!isLast ? <span aria-hidden className="absolute bottom-[-6px] left-[25.5px] top-[42px] w-px bg-separator" /> : null}
                        <div className={cn('relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full', badge.tone)}>
                          <badge.icon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1 pt-0.5">
                          <div className="flex items-baseline justify-between gap-3">
                            <p className="type-subhead truncate font-medium text-label">{humanizeAction(log.action)}</p>
                            <time dateTime={log.createdAt} className="type-footnote shrink-0 tabular-nums text-label-3">{timeFormat.format(new Date(log.createdAt))}</time>
                          </div>
                          <div className="type-footnote mt-0.5 flex min-w-0 items-center gap-1.5 text-label-2">
                            <EntityIcon className="h-3.5 w-3.5 shrink-0 text-label-3" />
                            <span className="shrink-0 capitalize">{log.entityType}</span>
                            {log.metadata ? <><span className="text-label-3">·</span><span className="min-w-0 truncate">{renderMetadata(log.metadata)}</span></> : null}
                          </div>
                        </div>
                      </li>
                    )
                  })}
                </ol>
              </Card>
            </section>
          ))}
        </div>
      )}
    </>
  )
}
