import { type ReactNode, useEffect, useState } from 'react'
import { Check, Clock, Copy, ExternalLink, File, Folder, Inbox, Link2, Link2Off, Send, UserCheck, UserMinus, Users } from 'lucide-react'
import { MetricCard } from '@/components/drive/MetricCard'
import { PageHeader } from '@/components/drive/PageHeader'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge, Banner, EmptyState, Skeleton } from '@/components/ui/feedback'
import { apiFetch, formatBytes, formatDate } from '@/lib/api'
import { toast } from '@/lib/toast'

type InviteTarget = { id: string; name: string; type: 'file' | 'folder'; mimeType?: string; sizeBytes?: string }
type Invite = {
  id: string
  email: string
  role: string
  status: string
  targetType: 'file' | 'folder'
  targetId: string
  target: InviteTarget | null
  createdAt: string
  acceptedAt: string | null
  user: { id: string; name: string; email: string } | null
}

type SharedLink = {
  id: string
  url: string | null
  createdAt: string
  expiresAt: string | null
  file: { id: string; name: string; mimeType: string; sizeBytes: string; folder?: { id: string; name: string } | null; connectedAccount?: { email: string; provider: string } }
}

function ResourceIcon({ type }: { type: 'file' | 'folder' }) {
  return (
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-accent-tint text-accent">
      {type === 'folder' ? <Folder className="h-[18px] w-[18px]" /> : <File className="h-[18px] w-[18px]" />}
    </div>
  )
}

function StatusBadge({ status }: { status: string }) {
  return <Badge tone={status === 'accepted' ? 'success' : 'warning'} className="capitalize">{status}</Badge>
}

function SectionTitle({ icon, title, count }: { icon: ReactNode; title: string; count?: number }) {
  return (
    <div className="mb-2 flex items-center gap-2 px-1 text-label-2 [&_svg]:h-4 [&_svg]:w-4">
      {icon}
      <h2 className="type-headline text-label">{title}</h2>
      {count ? <span className="type-footnote tabular-nums text-label-3">{count}</span> : null}
    </div>
  )
}

function ListSkeleton() {
  return (
    <div className="divide-y divide-separator">
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex items-center gap-3 px-4 py-3.5">
          <Skeleton className="h-9 w-9 rounded-[10px]" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-1/3" />
            <Skeleton className="h-3 w-1/4" />
          </div>
        </div>
      ))}
    </div>
  )
}

export function SharedPage() {
  const [sentInvites, setSentInvites] = useState<Invite[]>([])
  const [receivedInvites, setReceivedInvites] = useState<Invite[]>([])
  const [message, setMessage] = useState('')
  const [loaded, setLoaded] = useState(false)
  const [revokingId, setRevokingId] = useState<string | null>(null)
  const [links, setLinks] = useState<SharedLink[]>([])
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null)
  const pendingCount = sentInvites.filter((invite) => invite.status === 'pending').length
  const acceptedCount = sentInvites.filter((invite) => invite.status === 'accepted').length

  async function loadInvites() {
    const data = await apiFetch<{ sent: Invite[]; received: Invite[] }>('/invites')
    setSentInvites(data.sent)
    setReceivedInvites(data.received)
  }

  async function loadLinks() {
    const data = await apiFetch<{ shares: SharedLink[] }>('/files/shared-links')
    setLinks(data.shares)
  }

  async function copyLink(link: SharedLink) {
    if (!link.url) return
    try {
      await navigator.clipboard.writeText(link.url)
      setCopiedLinkId(link.id)
      window.setTimeout(() => setCopiedLinkId((current) => (current === link.id ? null : current)), 2000)
    } catch {
      toast('Couldn’t copy link', { tone: 'error' })
    }
  }

  async function revokeLink(link: SharedLink) {
    setRevokingId(link.id)
    try {
      await apiFetch(`/files/${link.file.id}/share`, { method: 'DELETE' })
      await loadLinks()
      toast('Link turned off', { description: `${link.file.name} is no longer public.` })
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Failed to turn off link')
    } finally {
      setRevokingId(null)
    }
  }

  useEffect(() => {
    Promise.all([loadInvites(), loadLinks()])
      .catch((error) => setMessage(error instanceof Error ? error.message : 'Failed to load shared resources'))
      .finally(() => setLoaded(true))
    window.addEventListener('chiragdrive:invites-changed', loadInvites)
    return () => window.removeEventListener('chiragdrive:invites-changed', loadInvites)
  }, [])

  async function revokeInvite(id: string) {
    await apiFetch(`/invites/${id}`, { method: 'DELETE' })
    await loadInvites()
  }

  async function handleRevoke(invite: Invite) {
    setRevokingId(invite.id)
    try {
      await revokeInvite(invite.id)
      toast('Access removed', { description: `${invite.email} can no longer open ${invite.target?.name ?? 'this item'}.` })
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Failed to revoke invite')
    } finally {
      setRevokingId(null)
    }
  }

  return (
    <>
      <PageHeader title="Shared" description="Public links you’ve created, people you’ve invited, and what others have shared with you." />
      {message ? <Banner tone="danger" className="mt-6" onDismiss={() => setMessage('')}>{message}</Banner> : null}

      <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard label="Public links" value={String(links.length)} icon={Link2} detail="Anyone with the link" />
        <MetricCard label="Invites" value={String(sentInvites.length + receivedInvites.length)} icon={Users} />
        <MetricCard label="Accepted" value={String(acceptedCount)} icon={UserCheck} detail="People with access" />
        <MetricCard label="Pending" value={String(pendingCount)} icon={Clock} detail="Waiting to accept" />
      </div>

      <section className="mt-10">
        <SectionTitle icon={<Link2 />} title="Public links" count={links.length} />
        <Card className="overflow-hidden">
          {!loaded ? (
            <ListSkeleton />
          ) : links.length === 0 ? (
            <EmptyState className="py-12" icon={<Link2 />} title="No public links" description="Right-click a file in All Files and choose Share Link to create one." />
          ) : (
            <ul className="divide-y divide-separator">
              {links.map((link) => (
                <li key={link.id} className="flex flex-col gap-3 px-4 py-3 transition-colors hover:bg-fill-2 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <ResourceIcon type="file" />
                    <div className="min-w-0">
                      <p className="type-subhead truncate font-medium text-label" title={link.file.name}>{link.file.name}</p>
                      <p className="type-footnote truncate text-label-2">
                        {formatBytes(link.file.sizeBytes)}
                        {link.file.folder ? ` · ${link.file.folder.name}` : ''}
                        <span className="text-label-3"> · Shared {formatDate(link.createdAt)}{link.expiresAt ? ` · Expires ${formatDate(link.expiresAt)}` : ''}</span>
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 pl-12 sm:pl-0">
                    {link.url ? (
                      <Button variant={copiedLinkId === link.id ? 'soft' : 'secondary'} size="sm" onClick={() => copyLink(link)}>
                        {copiedLinkId === link.id ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                        {copiedLinkId === link.id ? 'Copied' : 'Copy Link'}
                      </Button>
                    ) : null}
                    {link.url ? (
                      <a href={link.url} target="_blank" rel="noreferrer" className="pressable flex h-8 w-8 items-center justify-center rounded-lg text-label-2 hover:bg-fill hover:text-label" aria-label={`Open public page for ${link.file.name}`} title="Open">
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    ) : null}
                    <Button variant="danger" size="sm" className="ml-auto sm:ml-1" loading={revokingId === link.id} onClick={() => revokeLink(link)}>
                      {revokingId === link.id ? null : <Link2Off className="h-4 w-4" />}Turn Off
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </section>

      <section className="mt-8">
        <SectionTitle icon={<Inbox />} title="Shared with you" count={receivedInvites.length} />
        <Card className="overflow-hidden">
          {!loaded ? (
            <ListSkeleton />
          ) : receivedInvites.length === 0 ? (
            <EmptyState className="py-12" icon={<Inbox />} title="Nothing shared with you yet" description="When someone invites you to a file or folder, it shows up here." />
          ) : (
            <ul className="divide-y divide-separator">
              {receivedInvites.map((invite) => (
                <li key={invite.id} className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-fill-2">
                  <ResourceIcon type={invite.targetType} />
                  <div className="min-w-0 flex-1">
                    <p className="type-subhead truncate font-medium text-label">{invite.target?.name ?? 'Unavailable item'}</p>
                    <p className="type-footnote truncate capitalize text-label-2">
                      {invite.targetType} · {invite.role}{invite.target?.sizeBytes ? ` · ${formatBytes(invite.target.sizeBytes)}` : ''}
                    </p>
                  </div>
                  <StatusBadge status={invite.status} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </section>

      <section className="mt-8">
        <SectionTitle icon={<Send />} title="Shared by you" count={sentInvites.length} />
        <Card className="overflow-hidden">
          {!loaded ? (
            <ListSkeleton />
          ) : sentInvites.length === 0 ? (
            <EmptyState className="py-12" icon={<Send />} title="You haven’t shared anything yet" description="Right-click a file or folder in All Files and choose Invite to give someone access." />
          ) : (
            <ul className="divide-y divide-separator">
              {sentInvites.map((invite) => (
                <li key={invite.id} className="flex flex-col gap-3 px-4 py-3 transition-colors hover:bg-fill-2 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <ResourceIcon type={invite.targetType} />
                    <div className="min-w-0">
                      <p className="type-subhead truncate font-medium text-label">{invite.target?.name ?? 'Unavailable item'}</p>
                      <p className="type-footnote truncate text-label-2">
                        <span className="break-all">{invite.email}</span>
                        <span className="text-label-3"> · Invited {formatDate(invite.createdAt)}</span>
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 pl-12 sm:pl-0">
                    <Badge className="capitalize">{invite.role}</Badge>
                    <StatusBadge status={invite.status} />
                    <Button variant="danger" size="sm" className="ml-auto sm:ml-1" loading={revokingId === invite.id} onClick={() => handleRevoke(invite)}>
                      {revokingId === invite.id ? null : <UserMinus className="h-4 w-4" />}Revoke
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </section>
    </>
  )
}
