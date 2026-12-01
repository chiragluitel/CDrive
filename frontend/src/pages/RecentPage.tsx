import { CalendarDays, Clock, HardDrive } from 'lucide-react'
import { Link } from 'react-router-dom'
import { buttonVariants } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/feedback'
import { FileCollection, useFileActions, useFileCollection } from '@/components/drive/FileCollection'
import { MetricCard } from '@/components/drive/MetricCard'
import { PageHeader } from '@/components/drive/PageHeader'
import { formatBytes } from '@/lib/api'
import { updateFileFlags } from '@/lib/files'

const RECENT_LIMIT = 50

export function RecentPage() {
  const { files, loading, error, reload } = useFileCollection(`limit=${RECENT_LIMIT}`)
  const actions = useFileActions(reload)

  const startOfToday = new Date()
  startOfToday.setHours(0, 0, 0, 0)
  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000
  const addedToday = files.filter((file) => file.createdAt && new Date(file.createdAt) >= startOfToday).length
  const addedThisWeek = files.filter((file) => file.createdAt && new Date(file.createdAt).getTime() >= weekAgo)
  const weekBytes = addedThisWeek.reduce((sum, file) => sum + Number(file.sizeBytes ?? 0), 0)

  return (
    <>
      <PageHeader title="Recent" description={`The ${RECENT_LIMIT} files you added most recently, newest first.`} />

      <div className="mt-8 grid gap-3 sm:grid-cols-3">
        <MetricCard label="Added today" value={loading ? '—' : addedToday} icon={Clock} />
        <MetricCard label="Added this week" value={loading ? '—' : addedThisWeek.length} icon={CalendarDays} />
        <MetricCard label="Uploaded this week" value={loading ? '—' : formatBytes(String(weekBytes))} icon={HardDrive} />
      </div>

      <section className="mt-8">
        <FileCollection
          files={files}
          loading={loading}
          error={error}
          mode="recent"
          empty={
            <EmptyState
              icon={<Clock />}
              title="Nothing here yet"
              description="Files you upload will show up here, newest first."
              action={<Link to="/all-files" className={buttonVariants()}>Upload Files</Link>}
            />
          }
          menuActions={(file) => ({
            onDownload: () => actions.download(file),
            onShowInFolder: () => actions.showInFolder(file),
            onToggleStar: () => file.id && actions.run(() => updateFileFlags(file.id!, { starred: !file.starred }), file.starred ? 'Removed from Starred' : 'Added to Starred', 'Couldn’t update star', file.name),
            onArchive: () => file.id && actions.run(() => updateFileFlags(file.id!, { archived: true }), 'Archived', 'Couldn’t archive file', file.name),
          })}
        />
      </section>
    </>
  )
}
