import { useEffect, useState } from 'react'
import { ChevronDown, ChevronUp, Cloud, Database, Gauge, HardDrive, Link2, RefreshCw, Repeat, Timer } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge, Banner, EmptyState, ProgressBar, SegmentedControl, Skeleton } from '@/components/ui/feedback'
import { PageHeader } from '@/components/drive/PageHeader'
import { apiFetch, formatBytes } from '@/lib/api'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'

type StorageSummary = { totalBytes: string; usedBytes: string; availableBytes: string }
type ConnectedAccount = { id: string; email: string; displayName?: string | null; provider: string; status: string; storageAccount?: { totalBytes: string | null; usedBytes: string; availableBytes: string | null; lastSyncedAt: string | null } | null }
type RoutingMode = 'most_available' | 'round_robin' | 'priority'
type RoutingPolicy = { mode: RoutingMode; priorityAccountIds: string[]; roundRobinCursor: number }

const ROUTING_COPY: Record<RoutingMode, { title: string; description: string }> = {
  most_available: { title: 'Most available', description: 'Each upload goes to the account with the most free space. Best for keeping accounts evenly filled.' },
  round_robin: { title: 'Round robin', description: 'Uploads take turns across accounts, one after another, skipping any that are full.' },
  priority: { title: 'Priority order', description: 'Uploads fill the first account in the list, then move down only when it runs out of room.' },
}

/** Series colours for per-account segments. Semantic tokens only. */
const SERIES = ['var(--cat-doc)', 'var(--cat-photo)', 'var(--cat-video)', 'var(--success)', 'var(--warning)', 'var(--danger)']

const POPUP_HTML = '<html><head><title>Connecting…</title><style>body{font-family:-apple-system,BlinkMacSystemFont,system-ui,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;background:#f5f5f7;color:#6e6e73;-webkit-font-smoothing:antialiased}h2{color:#1d1d1f;font-weight:600;font-size:19px;letter-spacing:-0.01em;margin:0 0 6px}p{margin:0;font-size:14px}</style></head><body><div style="text-align:center;"><h2>Connecting to Google…</h2><p>Please wait while we redirect you.</p></div></body></html>'

function providerLabel(provider: string) {
  if (provider === 's3') return 'S3 Storage'
  return 'Google Drive'
}

function ProviderTile({ provider, className }: { provider: string; className?: string }) {
  const Icon = provider === 's3' ? Database : Cloud
  return (
    <div className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-[11px]', provider === 's3' ? 'bg-warning-tint text-warning' : 'bg-accent-tint text-accent', className)}>
      <Icon className="h-5 w-5" />
    </div>
  )
}

function storageLimitLabel(account: ConnectedAccount) {
  if (account.provider === 's3' && account.storageAccount?.totalBytes === null) return 'Unlimited'
  return formatBytes(account.storageAccount?.totalBytes)
}

function availableLabel(account: ConnectedAccount) {
  if (account.provider === 's3' && account.storageAccount?.availableBytes === null) return 'Unlimited'
  return formatBytes(account.storageAccount?.availableBytes)
}

function pct(account: ConnectedAccount) {
  const total = Number(account.storageAccount?.totalBytes ?? 0)
  const used = Number(account.storageAccount?.usedBytes ?? 0)
  return total > 0 ? Math.min(100, Math.round((used / total) * 100)) : 0
}

function usageTone(percent: number) {
  if (percent >= 90) return 'danger' as const
  if (percent >= 75) return 'warning' as const
  return 'accent' as const
}

function syncedLabel(value: string | null | undefined) {
  if (!value) return 'Never synced'
  const minutes = Math.round((Date.now() - new Date(value).getTime()) / 60_000)
  if (minutes < 1) return 'Synced just now'
  if (minutes < 60) return `Synced ${minutes} min ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `Synced ${hours} hr ago`
  return `Synced ${new Date(value).toLocaleDateString()}`
}

function isErrorMessage(text: string) {
  return /fail|error|could not|invalid/i.test(text)
}

export function QuotaTrackerPage() {
  const [summary, setSummary] = useState<StorageSummary | null>(null)
  const [accounts, setAccounts] = useState<ConnectedAccount[]>([])
  const [routingPolicy, setRoutingPolicy] = useState<RoutingPolicy>({ mode: 'most_available', priorityAccountIds: [], roundRobinCursor: 0 })
  const [message, setMessage] = useState('')
  const [autoRefresh, setAutoRefresh] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [syncingAccountId, setSyncingAccountId] = useState<string | null>(null)

  async function load() {
    const [summaryData, accountData, policyData] = await Promise.all([
      apiFetch<StorageSummary>('/storage/summary'),
      apiFetch<{ accounts: ConnectedAccount[] }>('/connected-accounts'),
      apiFetch<{ policy: RoutingPolicy }>('/storage/routing-policy'),
    ])
    setSummary(summaryData)
    setAccounts(accountData.accounts)
    setRoutingPolicy(policyData.policy)
  }

  async function refresh() {
    setRefreshing(true)
    try {
      await load()
    } finally {
      setRefreshing(false)
    }
  }

  useEffect(() => {
    load().catch((error) => setMessage(error instanceof Error ? error.message : 'Failed to load quota tracker'))
  }, [])

  useEffect(() => {
    if (!autoRefresh) return
    const timer = window.setInterval(() => load().catch(() => undefined), 35_000)
    return () => window.clearInterval(timer)
  }, [autoRefresh])

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      if (event.origin !== window.location.origin || event.data?.type !== 'GOOGLE_CONNECTED') return
      setMessage(event.data.status === 'success' ? 'Google Drive connected.' : 'Google Drive connection failed.')
      load().catch(() => undefined)
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [])

  async function connectDrive() {
    const popup = window.open('', 'google-drive-connect', 'width=540,height=720')
    if (popup) {
      popup.document.write(POPUP_HTML)
    }
    try {
      const data = await apiFetch<{ url: string }>('/connected-accounts/google/connect-url')
      if (popup) {
        popup.location.href = data.url
      } else {
        window.location.href = data.url
      }
    } catch (e) {
      if (popup) popup.close()
      console.error('Failed to start Google Drive connection from Quota Tracker', e)
    }
  }

  async function sync(accountId: string) {
    setSyncingAccountId(accountId)
    try {
      await apiFetch(`/connected-accounts/${accountId}/sync-quota`, { method: 'POST' })
      await load()
      toast('Storage synced')
    } finally {
      setSyncingAccountId(null)
    }
  }

  async function saveRoutingPolicy(nextPolicy: RoutingPolicy) {
    setRoutingPolicy(nextPolicy)
    const data = await apiFetch<{ policy: RoutingPolicy }>('/storage/routing-policy', { method: 'PATCH', body: JSON.stringify({ mode: nextPolicy.mode, priorityAccountIds: nextPolicy.priorityAccountIds }) })
    setRoutingPolicy(data.policy)
    setMessage('Upload routing policy updated.')
    toast('Upload routing updated')
  }

  function orderedAccounts() {
    const byId = new Map(accounts.map((account) => [account.id, account]))
    const ordered = routingPolicy.priorityAccountIds.map((id) => byId.get(id)).filter((account): account is ConnectedAccount => Boolean(account))
    const orderedIds = new Set(ordered.map((account) => account.id))
    return [...ordered, ...accounts.filter((account) => !orderedIds.has(account.id))]
  }

  function moveAccount(accountId: string, direction: -1 | 1) {
    const ids = orderedAccounts().map((account) => account.id)
    const index = ids.indexOf(accountId)
    const target = index + direction
    if (index < 0 || target < 0 || target >= ids.length) return
    const nextIds = [...ids]
    const [item] = nextIds.splice(index, 1)
    nextIds.splice(target, 0, item)
    saveRoutingPolicy({ ...routingPolicy, priorityAccountIds: nextIds }).catch((error) => setMessage(error instanceof Error ? error.message : 'Failed to update routing policy'))
  }

  const total = Number(summary?.totalBytes ?? 0)
  const used = Number(summary?.usedBytes ?? 0)
  const usedPercent = total > 0 ? Math.min(100, (used / total) * 100) : 0
  const colorFor = (accountId: string) => SERIES[Math.max(0, accounts.findIndex((a) => a.id === accountId)) % SERIES.length]

  return (
    <>
      <PageHeader
        title="Quota Tracker"
        description="How much room you have, where it lives, and where new uploads go."
        actions={
          <>
            <Button
              variant={autoRefresh ? 'soft' : 'secondary'}
              onClick={() => setAutoRefresh(!autoRefresh)}
              aria-pressed={autoRefresh}
              title="Refresh automatically every 35 seconds"
            >
              <Timer className="h-4 w-4" />Auto-refresh {autoRefresh ? 'On' : 'Off'}
            </Button>
            <Button variant="secondary" onClick={refresh} disabled={refreshing}>
              <RefreshCw className={cn('h-4 w-4', refreshing && 'animate-spin')} />{refreshing ? 'Refreshing…' : 'Refresh'}
            </Button>
            <Button onClick={connectDrive}><Link2 className="h-4 w-4" />Connect Drive</Button>
          </>
        }
      />

      {message ? <Banner tone={isErrorMessage(message) ? 'danger' : 'success'} className="mt-6" onDismiss={() => setMessage('')}>{message}</Banner> : null}

      {/* Overview: Apple-style storage bar */}
      <Card className="animate-rise mt-8 p-5 sm:p-6">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
          <div>
            <p className="type-subhead font-medium text-label-2">Combined storage</p>
            {summary ? (
              <p className="mt-1 tabular-nums text-label">
                <span className="type-large-title">{formatBytes(summary.usedBytes)}</span>
                <span className="type-title-3 ml-2 font-normal text-label-2">of {formatBytes(summary.totalBytes)} used</span>
              </p>
            ) : (
              <Skeleton className="mt-2 h-8 w-64" />
            )}
          </div>
          {summary ? <p className="type-callout tabular-nums text-label-2">{formatBytes(summary.availableBytes)} available</p> : null}
        </div>

        <div
          className="mt-5 flex h-3 w-full gap-px overflow-hidden rounded-full bg-cat-free"
          role="img"
          aria-label={`${Math.round(usedPercent)}% of combined storage used`}
        >
          {accounts.map((account) => {
            const bytes = Number(account.storageAccount?.usedBytes ?? 0)
            const width = total > 0 ? Math.min(100, (bytes / total) * 100) : 0
            return width > 0 ? (
              <span key={account.id} className="h-full transition-[width] duration-700 ease-apple" style={{ width: `${width}%`, backgroundColor: colorFor(account.id) }} title={`${account.email}: ${formatBytes(account.storageAccount?.usedBytes)}`} />
            ) : null
          })}
        </div>

        {accounts.length > 0 ? (
          <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
            {accounts.map((account) => (
              <li key={account.id} className="type-footnote flex min-w-0 items-center gap-1.5 text-label-2">
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: colorFor(account.id) }} />
                <span className="max-w-[14rem] truncate text-label">{account.displayName || account.email}</span>
                <span className="tabular-nums">{formatBytes(account.storageAccount?.usedBytes)}</span>
              </li>
            ))}
            <li className="type-footnote flex items-center gap-1.5 text-label-2">
              <span className="h-2 w-2 shrink-0 rounded-full bg-cat-free shadow-hairline" />
              <span className="text-label">Free</span>
              <span className="tabular-nums">{formatBytes(summary?.availableBytes)}</span>
            </li>
          </ul>
        ) : null}

        <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-separator sm:grid-cols-4">
          {[
            { label: 'Total', value: formatBytes(summary?.totalBytes) },
            { label: 'Used', value: formatBytes(summary?.usedBytes) },
            { label: 'Available', value: formatBytes(summary?.availableBytes) },
            { label: 'Accounts', value: String(accounts.length) },
          ].map((stat) => (
            <div key={stat.label} className="bg-surface-2 px-4 py-3">
              <dt className="type-footnote text-label-2">{stat.label}</dt>
              <dd className="type-title-3 mt-0.5 tabular-nums text-label">{summary ? stat.value : <Skeleton className="mt-1 h-5 w-16" />}</dd>
            </div>
          ))}
        </dl>
      </Card>

      {/* Upload routing */}
      <section className="mt-10">
        <div className="mb-3 px-1">
          <h2 className="type-title-3 text-label">Upload Routing</h2>
          <p className="type-subhead mt-0.5 text-label-2">Choose how each new upload picks an account.</p>
        </div>
        <Card className="overflow-hidden">
          <div className="p-4 sm:p-5">
            <SegmentedControl<RoutingMode>
              aria-label="Routing mode"
              className="w-full sm:w-auto"
              value={routingPolicy.mode}
              onChange={(mode) => saveRoutingPolicy({ ...routingPolicy, mode }).catch((error) => setMessage(error instanceof Error ? error.message : 'Failed to update routing policy'))}
              options={[
                { value: 'most_available', label: 'Most Available', icon: <Gauge /> },
                { value: 'round_robin', label: 'Round Robin', icon: <Repeat /> },
                { value: 'priority', label: 'Priority', icon: <ChevronUp /> },
              ]}
            />
            <p key={routingPolicy.mode} className="type-callout animate-fade mt-3 max-w-2xl text-label-2">{ROUTING_COPY[routingPolicy.mode].description}</p>
          </div>

          <div className="border-t border-separator">
            <div className="flex items-center justify-between px-4 pb-1 pt-3 sm:px-5">
              <p className="type-eyebrow text-label-3">Priority order</p>
              {routingPolicy.mode !== 'priority' ? <span className="type-caption text-label-3">Used when mode is Priority</span> : null}
            </div>
            {accounts.length === 0 ? (
              <p className="type-subhead px-4 pb-4 pt-1 text-label-2 sm:px-5">Connect storage accounts to configure routing.</p>
            ) : (
              <ol className={cn('divide-y divide-separator transition-opacity duration-200', routingPolicy.mode !== 'priority' && 'opacity-70')}>
                {orderedAccounts().map((account, index) => (
                  <li key={account.id} className="flex items-center gap-3 px-4 py-2.5 sm:px-5">
                    <span className="type-subhead w-5 shrink-0 text-center font-semibold tabular-nums text-label-3">{index + 1}</span>
                    <ProviderTile provider={account.provider} className="h-8 w-8 rounded-lg [&_svg]:h-4 [&_svg]:w-4" />
                    <div className="min-w-0 flex-1">
                      <p className="type-subhead truncate font-medium text-label">{account.displayName || account.email}</p>
                      <p className="type-caption truncate tabular-nums text-label-2">{providerLabel(account.provider)} · {formatBytes(account.storageAccount?.usedBytes)} used · {availableLabel(account)} free</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-0.5">
                      <Button variant="ghost" size="icon-sm" onClick={() => moveAccount(account.id, -1)} disabled={index === 0} aria-label={`Move ${account.email} up`}><ChevronUp className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="icon-sm" onClick={() => moveAccount(account.id, 1)} disabled={index === accounts.length - 1} aria-label={`Move ${account.email} down`}><ChevronDown className="h-4 w-4" /></Button>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </Card>
      </section>

      {/* Per-account */}
      <section className="mt-10">
        <div className="mb-3 px-1">
          <h2 className="type-title-3 text-label">Accounts</h2>
          <p className="type-subhead mt-0.5 text-label-2">Usage for each connected account. Sync to fetch the latest numbers.</p>
        </div>
        {accounts.length === 0 ? (
          <Card>
            <EmptyState
              icon={<HardDrive />}
              title="No connected drives"
              description="Connect Google Drive or S3-compatible storage to start tracking quota."
              action={<Button onClick={connectDrive}><Link2 className="h-4 w-4" />Connect Drive</Button>}
            />
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {accounts.map((account) => {
              const percent = pct(account)
              const syncing = syncingAccountId === account.id
              return (
                <Card key={account.id} className="animate-rise p-5">
                  <div className="flex items-start gap-3">
                    <ProviderTile provider={account.provider} />
                    <div className="min-w-0 flex-1">
                      <p className="type-headline truncate text-label">{account.displayName || account.email}</p>
                      <p className="type-footnote truncate text-label-2">{providerLabel(account.provider)}{account.displayName ? ` · ${account.email}` : ''}</p>
                    </div>
                    <Button variant="ghost" size="icon-sm" onClick={() => sync(account.id)} disabled={syncing} aria-label={`Sync ${account.email}`} title="Sync quota">
                      <RefreshCw className={cn('h-4 w-4', syncing && 'animate-spin')} />
                    </Button>
                  </div>
                  <div className="mt-5">
                    <div className="mb-2 flex items-baseline justify-between gap-3">
                      <span className="type-subhead tabular-nums text-label">
                        {formatBytes(account.storageAccount?.usedBytes)} <span className="text-label-2">of {storageLimitLabel(account)}</span>
                      </span>
                      {percent >= 90 ? <Badge tone="danger">Almost full</Badge> : percent >= 75 ? <Badge tone="warning">{percent}%</Badge> : <span className="type-footnote tabular-nums text-label-2">{percent}%</span>}
                    </div>
                    <ProgressBar value={percent} tone={usageTone(percent)} className="h-2" label={`${account.email} storage used`} />
                    <div className="type-footnote mt-2.5 flex items-center justify-between gap-3 text-label-2">
                      <span className="tabular-nums">{availableLabel(account)} available</span>
                      <span className="text-label-3">{syncedLabel(account.storageAccount?.lastSyncedAt)}</span>
                    </div>
                  </div>
                </Card>
              )
            })}
          </div>
        )}
      </section>
    </>
  )
}
