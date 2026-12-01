import { Archive, ArchiveRestore, HardDrive, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/ui/feedback'
import { FileCollection, useFileActions, useFileCollection } from '@/components/drive/FileCollection'
import { MetricCard } from '@/components/drive/MetricCard'
import { PageHeader } from '@/components/drive/PageHeader'
import { apiFetch, formatBytes } from '@/lib/api'
import { updateFileFlags } from '@/lib/files'

export function ArchivedPage() {
  const { files, loading, error, reload } = useFileCollection('archived=1')
  const actions = useFileActions(reload)
  const totalBytes = files.reduce((sum, file) => sum + Number(file.sizeBytes ?? 0), 0)

  function moveToTrash(fileIds: string[]) {
    return apiFetch('/files/batch', { method: 'DELETE', body: JSON.stringify({ fileIds }) }).then(() => {
      window.dispatchEvent(new Event('chiragdrive:storage-changed'))
    })
  }

  return (
    <>
      <PageHeader
        title="Archived"
        description="Files you’ve put away. They’re hidden from All Files but stay stored, shareable and searchable here."
      />

      <div className="mt-8 grid gap-3 sm:grid-cols-2">
        <MetricCard label="Archived files" value={loading ? '—' : files.length} icon={Archive} />
        <MetricCard label="Storage used" value={loading ? '—' : formatBytes(String(totalBytes))} icon={HardDrive} detail="Archived files still count toward your quota." />
      </div>

      <section className="mt-8">
        <FileCollection
          files={files}
          loading={loading}
          error={error}
          mode="archived"
          empty={
            <EmptyState
              icon={<Archive />}
              title="Nothing archived"
              description="Right-click a file in All Files and choose Archive to tuck it away without deleting it."
            />
          }
          menuActions={(file) => ({
            onDownload: () => actions.download(file),
            onUnarchive: () => file.id && actions.run(() => updateFileFlags(file.id!, { archived: false }), 'Moved back to All Files', 'Couldn’t unarchive file', file.name),
            onDelete: () => file.id && actions.run(() => moveToTrash([file.id!]), 'Moved to Recycle Bin', 'Couldn’t delete file', file.name),
          })}
          selectionActions={(selected, clear) => (
            <>
              <Button size="sm" variant="secondary" onClick={() => actions.run(() => Promise.all(selected.map((file) => updateFileFlags(file.id!, { archived: false }))).then(clear), `Unarchived ${selected.length} file${selected.length === 1 ? '' : 's'}`, 'Couldn’t unarchive files')}>
                <ArchiveRestore className="h-4 w-4" />Unarchive
              </Button>
              <Button size="sm" variant="danger" onClick={() => actions.run(() => moveToTrash(selected.map((file) => file.id!)).then(clear), `Moved ${selected.length} to Recycle Bin`, 'Couldn’t delete files')}>
                <Trash2 className="h-4 w-4" />Move to Recycle Bin
              </Button>
            </>
          )}
        />
      </section>
    </>
  )
}
