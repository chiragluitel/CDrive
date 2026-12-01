import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Download, ExternalLink, FileArchive, FileText, ImageIcon, LinkIcon, Play, Table2 } from 'lucide-react'
import { buttonVariants } from '@/components/ui/button'
import { BrandLogo } from '@/components/drive/BrandLogo'
import { Skeleton } from '@/components/ui/feedback'
import { API_URL, BASE_PATH, apiFetch, formatBytes, formatDate } from '@/lib/api'
import { createPlyr, ensurePlyr } from '@/lib/plyr'
import { getPreviewKind, isSpreadsheetMimeType, officeViewerUrl } from '@/lib/preview'
import { cn } from '@/lib/utils'

type PublicFile = { name: string; mimeType: string; sizeBytes: string; createdAt: string }

function fileIcon(file: PublicFile, kind: ReturnType<typeof getPreviewKind>, className = 'h-5 w-5') {
  if (kind === 'image') return <ImageIcon className={className} />
  if (kind === 'video') return <Play className={className} />
  if (isSpreadsheetMimeType(file.mimeType)) return <Table2 className={className} />
  if (kind === 'document') return <FileText className={className} />
  if (kind === 'office') return <FileText className={className} />
  return <FileArchive className={className} />
}

function UnsupportedPreview({ file, kind, downloadUrl }: { file: PublicFile; kind: ReturnType<typeof getPreviewKind>; downloadUrl: string }) {
  return (
    <div className="animate-materialize flex w-full max-w-sm flex-col items-center rounded-[22px] bg-surface px-8 py-10 text-center shadow-raised">
      <div className="flex h-20 w-20 items-center justify-center rounded-[20px] bg-fill-2 text-label-2">
        {fileIcon(file, kind, 'h-9 w-9')}
      </div>
      <h2 className="type-title-3 mt-5 break-words text-label">{file.name}</h2>
      <p className="type-subhead mt-1 tabular-nums text-label-2">{formatBytes(file.sizeBytes)}</p>
      <p className="type-callout mt-4 text-label-2">This file can’t be previewed in the browser. Download it to open it on your device.</p>
      <a href={downloadUrl} download className={cn(buttonVariants({ size: 'lg' }), 'mt-6 w-full')}>
        <Download className="h-4 w-4" />Download
      </a>
    </div>
  )
}

export function PublicFilePage({ embed = false }: { embed?: boolean }) {
  const { token } = useParams()
  const [file, setFile] = useState<PublicFile | null>(null)
  const [failed, setFailed] = useState(false)
  const [imageLoaded, setImageLoaded] = useState(false)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const previewUrl = `${API_URL}/public/files/${token}/preview`
  const downloadUrl = `${API_URL}/public/files/${token}/download`
  const kind = getPreviewKind(file?.mimeType)

  useEffect(() => {
    setFailed(false)
    apiFetch<{ file: PublicFile }>(`/public/files/${token}`, { skipAuth: true })
      .then((data) => setFile(data.file))
      .catch(() => {
        setFile(null)
        setFailed(true)
      })
  }, [token])

  useEffect(() => {
    document.title = file ? `${file.name} | ChiragDrive` : 'Shared file | ChiragDrive'
    return () => {
      document.title = 'ChiragDrive'
    }
  }, [file])

  useEffect(() => {
    if (kind !== 'video' || !videoRef.current) return undefined
    let disposed = false
    let player: { destroy: () => void } | null = null

    ensurePlyr().then(() => {
      if (disposed || !videoRef.current) return
      player = createPlyr(videoRef.current)
    }).catch(() => undefined)

    return () => {
      disposed = true
      player?.destroy()
    }
  }, [kind, previewUrl])

  if (failed) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center bg-canvas px-6">
        <div className="animate-rise flex max-w-sm flex-col items-center text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-[18px] bg-fill-2 text-label-3">
            <LinkIcon className="h-7 w-7" />
          </div>
          <h1 className="type-title-2 mt-5 text-label">This link isn’t available</h1>
          <p className="type-body mt-2 text-label-2">It may have expired, been turned off by its owner, or the file was deleted. Ask the person who shared it for a new link.</p>
        </div>
        <span className="type-footnote mt-12 flex items-center gap-2 text-label-3">
          <BrandLogo className="h-5 w-5" />ChiragDrive
        </span>
      </main>
    )
  }

  if (!file) {
    if (embed) {
      return <main className="flex h-dvh items-center justify-center bg-black" aria-busy="true"><span className="sr-only">Loading shared file</span></main>
    }
    return (
      <main className="flex min-h-dvh flex-col bg-canvas" aria-busy="true">
        <span className="sr-only" role="status">Loading shared file</span>
        <div className="flex h-16 items-center gap-3 border-b border-separator px-4 sm:px-6">
          <Skeleton className="h-10 w-10 rounded-xl" />
          <div className="grid gap-1.5">
            <Skeleton className="h-3.5 w-48" />
            <Skeleton className="h-3 w-32" />
          </div>
          <Skeleton className="ml-auto h-9 w-28 rounded-[10px]" />
        </div>
        <div className="flex flex-1 items-center justify-center p-4 sm:p-8">
          <Skeleton className="h-[60vh] w-full max-w-4xl rounded-[22px]" />
        </div>
      </main>
    )
  }

  const framed = kind === 'document' || kind === 'office'

  const preview = (
    <div className="flex h-full w-full items-center justify-center">
      {kind === 'image' ? (
        <img
          src={previewUrl}
          alt={file.name}
          onLoad={() => setImageLoaded(true)}
          className={cn(
            'max-h-full max-w-full object-contain transition-[opacity,transform] duration-500 ease-apple',
            !embed && 'rounded-xl shadow-raised',
            imageLoaded ? 'scale-100 opacity-100' : 'scale-[0.98] opacity-0',
          )}
        />
      ) : null}
      {kind === 'video' ? <div className={cn('shared-video-shell', !embed && 'overflow-hidden rounded-2xl shadow-raised')}><video ref={videoRef} controls playsInline preload="metadata"><source src={previewUrl} type={file.mimeType} /></video></div> : null}
      {kind === 'document' ? <iframe src={previewUrl} title={file.name} className="h-full w-full border-0 bg-white" /> : null}
      {kind === 'office' ? <iframe src={officeViewerUrl(previewUrl)} title={file.name} className="h-full w-full border-0 bg-white" /> : null}
      {!kind ? <UnsupportedPreview file={file} kind={kind} downloadUrl={downloadUrl} /> : null}
    </div>
  )

  if (embed) {
    return <main className="h-dvh overflow-hidden bg-black">{preview}</main>
  }

  return (
    <main className="flex h-dvh flex-col overflow-hidden bg-canvas">
      <header className="material relative z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-separator px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-fill-2 text-label-2">
            {fileIcon(file, kind)}
          </div>
          <div className="min-w-0">
            <h1 className="type-headline truncate text-label">{file.name}</h1>
            <p className="type-footnote truncate tabular-nums text-label-2">{formatBytes(file.sizeBytes)} · Shared {formatDate(file.createdAt)}</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <a href={`${BASE_PATH}/public/files/${token}/embed`} target="_blank" rel="noreferrer" className={cn(buttonVariants({ variant: 'ghost' }), 'hidden sm:inline-flex')} title="Open embeddable view">
            <ExternalLink className="h-4 w-4" />Embed
          </a>
          <a href={downloadUrl} download className={buttonVariants()}>
            <Download className="h-4 w-4" /><span className="max-sm:sr-only">Download</span>
          </a>
        </div>
      </header>

      <section className="flex min-h-0 flex-1 items-center justify-center p-3 sm:p-8">
        {framed ? (
          <div className="animate-rise h-full w-full max-w-5xl overflow-hidden rounded-2xl bg-surface shadow-raised">{preview}</div>
        ) : (
          <div className="h-full w-full">{preview}</div>
        )}
      </section>

      <footer className="flex shrink-0 justify-center pb-4">
        <span className="type-caption flex items-center gap-1.5 text-label-3">
          Shared with <BrandLogo className="h-4 w-4" />ChiragDrive
        </span>
      </footer>
    </main>
  )
}
