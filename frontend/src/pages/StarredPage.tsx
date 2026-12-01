import { HardDrive, Star } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/feedback'
import { FileCollection, useFileActions, useFileCollection } from '@/components/drive/FileCollection'
import { MetricCard } from '@/components/drive/MetricCard'
import { PageHeader } from '@/components/drive/PageHeader'
import { formatBytes } from '@/lib/api'
import { updateFileFlags } from '@/lib/files'
import { Link } from 'react-router-dom'

export function StarredPage() {
  const { files, loading, error, reload } = useFileCollection('starred=1')
  const actions = useFileActions(reload)
  const totalBytes = files.reduce((sum, file) => sum + Number(file.sizeBytes ?? 0), 0)

  return (
    <>
      <PageHeader title="Starred" description="Files you’ve starred for quick access. Right-click any file in All Files to star it." />

      <div className="mt-8 grid gap-3 sm:grid-cols-2">
        <MetricCard label="Starred files" value={loading ? '—' : files.length} icon={Star} />
        <MetricCard label="Total size" value={loading ? '—' : formatBytes(String(totalBytes))} icon={HardDrive} />
      </div>

      <section className="mt-8">
        <FileCollection
          files={files}
          loading={loading}
          error={error}
          mode="starred"
          empty={
            <EmptyState
              icon={<Star />}
              title="No starred files"
              description="Right-click a file and choose Add to Starred to keep it one click away."
              action={<Link to="/all-files" className={buttonVariants({ variant: 'secondary' })}>Go to All Files</Link>}
            />
          }
          menuActions={(file) => ({
            onDownload: () => actions.download(file),
            onShowInFolder: () => actions.showInFolder(file),
            onToggleStar: () => file.id && actions.run(() => updateFileFlags(file.id!, { starred: false }), 'Removed from Starred', 'Couldn’t update star', file.name),
          })}
          selectionActions={(selected, clear) => (
            <Button size="sm" variant="secondary" onClick={() => actions.run(() => Promise.all(selected.map((file) => updateFileFlags(file.id!, { starred: false }))).then(clear), `Removed ${selected.length} from Starred`, 'Couldn’t update stars')}>
              Remove from Starred
            </Button>
          )}
        />
      </section>
    </>
  )
}
