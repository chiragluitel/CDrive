import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Check, ChevronDown, Cloud, Copy, Database, Download, FileUp, HardDrive, KeyRound, Link2, RefreshCw, ShieldCheck, Trash2, Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge, Banner, EmptyState, ProgressBar, Skeleton } from '@/components/ui/feedback'
import { Field, Input } from '@/components/ui/input'
import { DummyModal } from '@/components/drive/DummyModal'
import { PageHeader } from '@/components/drive/PageHeader'
import { apiFetch, formatBytes, API_URL, BASE_PATH } from '@/lib/api'
import { getGravatarUrl } from '@/lib/gravatar'
import { getStoredUser, getAccessToken, clearAuthSession, updateStoredUser, type AuthUser } from '@/lib/auth'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'

type ConnectedAccount = { id: string; provider: string; email: string; displayName?: string | null; status: string; storageAccount?: { totalBytes: string | null; usedBytes: string; availableBytes: string | null; lastSyncedAt: string | null } | null }

function providerLabel(provider: string) {
  if (provider === 's3') return 'S3 Storage'
  return 'Google Drive'
}

function storageLimitLabel(account: ConnectedAccount) {
  if (account.provider === 's3' && account.storageAccount?.totalBytes === null) return 'Unlimited'
  return formatBytes(account.storageAccount?.totalBytes)
}

function availableLabel(account: ConnectedAccount) {
  if (account.provider === 's3' && account.storageAccount?.availableBytes === null) return 'Unlimited'
  return formatBytes(account.storageAccount?.availableBytes)
}

function usagePercent(account: ConnectedAccount) {
  const total = Number(account.storageAccount?.totalBytes ?? 0)
  const used = Number(account.storageAccount?.usedBytes ?? 0)
  return total > 0 ? Math.min(100, (used / total) * 100) : 0
}

function isErrorMessage(text: string) {
  return /fail|error|could not|invalid|denied|expired/i.test(text)
}

function relativeTime(value: string | null | undefined) {
  if (!value) return 'Never synced'
  const diff = Date.now() - new Date(value).getTime()
  const minutes = Math.round(diff / 60_000)
  if (minutes < 1) return 'Synced just now'
  if (minutes < 60) return `Synced ${minutes} min ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `Synced ${hours} hr ago`
  return `Synced ${new Date(value).toLocaleDateString()}`
}

const POPUP_HTML = '<html><head><title>Connecting…</title><style>body{font-family:-apple-system,BlinkMacSystemFont,system-ui,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;background:#f5f5f7;color:#6e6e73;-webkit-font-smoothing:antialiased}h2{color:#1d1d1f;font-weight:600;font-size:19px;letter-spacing:-0.01em;margin:0 0 6px}p{margin:0;font-size:14px}</style></head><body><div style="text-align:center;"><h2>Connecting to Google…</h2><p>Please wait while we redirect you.</p></div></body></html>'

/** Section heading that sits above an inset grouped card. */
function SectionHeader({ title, description, actions }: { title: ReactNode; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-3 flex flex-col gap-3 px-1 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h2 className="type-title-3 text-label">{title}</h2>
        {description ? <p className="type-subhead mt-0.5 text-label-2">{description}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  )
}

function ProviderTile({ provider, className }: { provider: string; className?: string }) {
  const Icon = provider === 's3' ? Database : Cloud
  return (
    <div className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-[11px]', provider === 's3' ? 'bg-warning-tint text-warning' : 'bg-accent-tint text-accent', className)}>
      <Icon className="h-5 w-5" />
    </div>
  )
}

function StepNumber({ n, done, active }: { n: number; done?: boolean; active?: boolean }) {
  return (
    <span className={cn('type-caption flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-semibold tabular-nums transition-colors duration-200', done ? 'bg-success text-white' : active ? 'bg-accent text-on-accent' : 'bg-fill text-label-2')}>
      {done ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : n}
    </span>
  )
}

const S3_STEPS = [
  { title: 'Bucket', description: 'Where your files will live.' },
  { title: 'Credentials', description: 'An access key with read and write permission on that bucket.' },
  { title: 'Options', description: 'Optional limits and compatibility settings.' },
] as const

export function SettingsPage() {
  const user = getStoredUser()
  const [isAdmin, setIsAdmin] = useState(user?.role === 'admin')
  const [accounts, setAccounts] = useState<ConnectedAccount[]>([])
  const [loaded, setLoaded] = useState(false)
  const [message, setMessage] = useState('')
  const [connecting, setConnecting] = useState(false)
  const [s3Open, setS3Open] = useState(false)
  const [s3Step, setS3Step] = useState(0)
  const [connectingS3, setConnectingS3] = useState(false)
  const [s3Form, setS3Form] = useState({ name: '', bucket: '', region: 'us-east-1', endpoint: '', accessKeyId: '', secretAccessKey: '', forcePathStyle: false, quotaBytes: '' })
  const [syncingAccountId, setSyncingAccountId] = useState<string | null>(null)
  const [disconnectingAccountId, setDisconnectingAccountId] = useState<string | null>(null)
  const [accountToDisconnect, setAccountToDisconnect] = useState<ConnectedAccount | null>(null)
  const [profileImageUrl, setProfileImageUrl] = useState('')
  const [avatarError, setAvatarError] = useState(false)

  // Google OAuth Config states
  const [googleClientId, setGoogleClientId] = useState('')
  const [googleClientSecret, setGoogleClientSecret] = useState('')
  const [googleRedirectUri, setGoogleRedirectUri] = useState('')
  const [defaultRedirectUri, setDefaultRedirectUri] = useState('')
  const [hasSecret, setHasSecret] = useState(false)
  const [savingGoogleConfig, setSavingGoogleConfig] = useState(false)
  const [showGoogleHelp, setShowGoogleHelp] = useState(false)
  const [copiedRedirect, setCopiedRedirect] = useState(false)

  // Backup & Restore states
  const [downloadingBackup, setDownloadingBackup] = useState(false)
  const [restoringBackup, setRestoringBackup] = useState(false)
  const [restoreFile, setRestoreFile] = useState<File | null>(null)
  const [restoreMessage, setRestoreMessage] = useState('')
  const [restoreSuccess, setRestoreSuccess] = useState(false)
  const restoreInputRef = useRef<HTMLInputElement>(null)

  async function downloadBackup() {
    setDownloadingBackup(true)
    try {
      const token = getAccessToken()
      const response = await fetch(`${API_URL}/system/backup`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })
      if (!response.ok) {
        throw new Error('Failed to retrieve database backup.')
      }
      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'chiragdrive-backup.db'
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.URL.revokeObjectURL(url)
      toast('Backup downloaded')
    } catch (err: any) {
      alert('Failed to download backup: ' + err.message)
    } finally {
      setDownloadingBackup(false)
    }
  }

  function handleRestoreFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    if (e.target.files && e.target.files.length > 0) {
      setRestoreFile(e.target.files[0])
    } else {
      setRestoreFile(null)
    }
  }

  async function restoreBackup() {
    if (!restoreFile) return
    if (!confirm('WARNING: Restoring database will overwrite all your current configurations, connected accounts, virtual folders, and user accounts. The server will restart. Are you sure you want to proceed?')) {
      return
    }

    setRestoringBackup(true)
    setRestoreMessage('')
    setRestoreSuccess(false)

    try {
      const token = getAccessToken()
      const formData = new FormData()
      formData.append('file', restoreFile)

      const response = await fetch(`${API_URL}/system/restore`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      })

      const data = await response.json()
      if (!response.ok) {
        throw new Error(data.message || 'Failed to restore database.')
      }

      setRestoreSuccess(true)
      setRestoreMessage(data.message || 'Database restored successfully! Logging you out and reloading...')

      setTimeout(() => {
        clearAuthSession()
        window.location.href = `${BASE_PATH}/login`
      }, 4000)

    } catch (err: any) {
      setRestoreSuccess(false)
      setRestoreMessage(err.message || 'Failed to restore database.')
    } finally {
      setRestoringBackup(false)
    }
  }

  async function saveGoogleConfig(event: FormEvent) {
    event.preventDefault()
    setSavingGoogleConfig(true)
    setMessage('')
    try {
      const res = await apiFetch<{ message: string }>('/system/google-config', {
        method: 'POST',
        body: JSON.stringify({
          clientId: googleClientId,
          clientSecret: googleClientSecret || undefined,
          redirectUri: googleRedirectUri || defaultRedirectUri,
        }),
      })
      setMessage(res.message || 'Google OAuth credentials saved.')
      toast('Google credentials saved')
      setHasSecret(true)
      setGoogleClientSecret('')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Failed to save Google OAuth configuration')
    } finally {
      setSavingGoogleConfig(false)
    }
  }

  async function load() {
    const data = await apiFetch<{ accounts: ConnectedAccount[] }>('/connected-accounts')
    setAccounts(data.accounts)

    // Instance-wide settings (Google credentials, backup/restore) are admin-only.
    const me = await apiFetch<{ user: AuthUser }>('/auth/me')
    updateStoredUser(me.user)
    const admin = me.user.role === 'admin'
    setIsAdmin(admin)
    if (!admin) return

    try {
      const configData = await apiFetch<{ exists: boolean; clientId: string; redirectUri: string; hasSecret: boolean; defaultRedirectUri: string }>('/system/google-config')
      if (configData.exists) {
        setGoogleClientId(configData.clientId || '')
        setGoogleRedirectUri(configData.redirectUri || '')
        setHasSecret(configData.hasSecret || false)
      }
      setDefaultRedirectUri(configData.defaultRedirectUri || '')
    } catch (e) {
      console.error('Failed to load global Google config', e)
    }
  }

  useEffect(() => {
    load()
      .catch((error) => setMessage(error instanceof Error ? error.message : 'Failed to load settings'))
      .finally(() => setLoaded(true))
  }, [])

  useEffect(() => {
    setAvatarError(false)
    getGravatarUrl(user?.email, 96).then(setProfileImageUrl).catch(() => setProfileImageUrl(''))
  }, [user?.email])

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      if (event.origin !== window.location.origin || event.data?.type !== 'GOOGLE_CONNECTED') return
      setMessage(event.data.status === 'success' ? 'Google Drive connected.' : 'Google Drive connection failed.')
      if (event.data.status === 'success') toast('Google Drive connected')
      else toast('Google Drive connection failed', { tone: 'error' })
      load().then(() => {
        window.dispatchEvent(new Event('chiragdrive:storage-changed'))
      }).catch(() => undefined)
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [])

  async function connectDrive() {
    setConnecting(true)
    setMessage('')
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
    } catch (error) {
      if (popup) popup.close()
      setMessage(error instanceof Error ? error.message : 'Failed to start Google Drive connection')
    } finally {
      setConnecting(false)
    }
  }

  async function sync(accountId: string) {
    setSyncingAccountId(accountId)
    try {
      await apiFetch(`/connected-accounts/${accountId}/sync-quota`, { method: 'POST' })
      await load()
      window.dispatchEvent(new Event('chiragdrive:storage-changed'))
      toast('Storage synced')
    } finally {
      setSyncingAccountId(null)
    }
  }

  async function disconnect() {
    if (!accountToDisconnect) return
    setDisconnectingAccountId(accountToDisconnect.id)
    setMessage('')
    try {
      await apiFetch(`/connected-accounts/${accountToDisconnect.id}`, { method: 'DELETE' })
      setAccountToDisconnect(null)
      setMessage('Storage account disconnected.')
      toast('Storage account disconnected')
      await load()
      window.dispatchEvent(new Event('chiragdrive:storage-changed'))
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Failed to disconnect Google Drive account')
    } finally {
      setDisconnectingAccountId(null)
    }
  }

  async function connectS3(event: FormEvent) {
    event.preventDefault()
    setConnectingS3(true)
    setMessage('')
    try {
      await apiFetch('/connected-accounts/s3', { method: 'POST', body: JSON.stringify({ ...s3Form, endpoint: s3Form.endpoint || undefined, quotaBytes: s3Form.quotaBytes || null }) })
      setS3Open(false)
      setS3Form({ name: '', bucket: '', region: 'us-east-1', endpoint: '', accessKeyId: '', secretAccessKey: '', forcePathStyle: false, quotaBytes: '' })
      setMessage('S3 storage connected.')
      toast('S3 storage connected')
      await load()
      window.dispatchEvent(new Event('chiragdrive:storage-changed'))
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Failed to connect S3 storage')
    } finally {
      setConnectingS3(false)
    }
  }

  function openS3() {
    setS3Step(0)
    setS3Open(true)
  }

  function onS3Submit(event: FormEvent) {
    // Earlier steps advance; only the last step connects. Native `required` checks run on the visible step first.
    if (s3Step < S3_STEPS.length - 1) {
      event.preventDefault()
      setS3Step((step) => step + 1)
      return
    }
    connectS3(event)
  }

  function copyRedirect() {
    navigator.clipboard.writeText(googleRedirectUri || defaultRedirectUri).then(() => {
      setCopiedRedirect(true)
      window.setTimeout(() => setCopiedRedirect(false), 1600)
    }).catch(() => undefined)
  }

  const quotaPreview = s3Form.quotaBytes && !Number.isNaN(Number(s3Form.quotaBytes)) ? formatBytes(s3Form.quotaBytes) : null
  const isLastS3Step = s3Step === S3_STEPS.length - 1

  return (
    <>
      <PageHeader title="Settings" description="Your profile, connected storage, and workspace configuration." />

      {message ? (
        <Banner tone={isErrorMessage(message) ? 'danger' : 'success'} className="mt-6" onDismiss={() => setMessage('')}>{message}</Banner>
      ) : null}

      <div className="mx-auto mt-8 grid max-w-3xl gap-10">
        {/* Profile */}
        <Card className="animate-rise flex items-center gap-4 p-5">
          {!profileImageUrl || avatarError ? (
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-gradient-to-b from-[#a1a1a6] to-[#7c7c80] text-2xl font-semibold text-white">
              {(user?.name ?? user?.email ?? 'U').trim().charAt(0).toUpperCase()}
            </div>
          ) : (
            <img
              src={profileImageUrl}
              alt=""
              className="h-16 w-16 shrink-0 rounded-full object-cover shadow-hairline"
              onError={() => setAvatarError(true)}
            />
          )}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="type-title-2 truncate text-label">{user?.name ?? 'User'}</h2>
              {isAdmin ? <Badge tone="accent"><ShieldCheck className="h-3 w-3" />Administrator</Badge> : null}
            </div>
            <p className="type-callout mt-0.5 truncate text-label-2">{user?.email ?? '—'}</p>
          </div>
        </Card>

        {/* Storage accounts */}
        <section>
          <SectionHeader
            title="Storage Accounts"
            description="Uploads are routed to whichever connected account has room."
            actions={
              <>
                <Button variant="secondary" size="sm" onClick={openS3}><Database className="h-4 w-4" />Add S3</Button>
                <Button size="sm" onClick={connectDrive} loading={connecting}>{connecting ? null : <Link2 className="h-4 w-4" />}{connecting ? 'Opening…' : 'Connect Google Drive'}</Button>
              </>
            }
          />
          <Card className="overflow-hidden">
            {!loaded ? (
              <div className="divide-y divide-separator">
                {[0, 1].map((i) => (
                  <div key={i} className="flex items-center gap-3 p-4">
                    <Skeleton className="h-10 w-10 rounded-[11px]" />
                    <div className="flex-1 space-y-2"><Skeleton className="h-3.5 w-48" /><Skeleton className="h-2.5 w-32" /></div>
                  </div>
                ))}
              </div>
            ) : accounts.length === 0 ? (
              <EmptyState
                icon={<HardDrive />}
                title="No storage connected"
                description="Connect a Google Drive account or any S3-compatible bucket to start uploading."
                action={
                  <>
                    <Button variant="secondary" onClick={openS3}><Database className="h-4 w-4" />Add S3 Bucket</Button>
                    <Button onClick={connectDrive} loading={connecting}>{connecting ? null : <Link2 className="h-4 w-4" />}Connect Google Drive</Button>
                  </>
                }
              />
            ) : (
              <ul className="divide-y divide-separator">
                {accounts.map((account) => {
                  const percent = usagePercent(account)
                  const syncing = syncingAccountId === account.id
                  return (
                    <li key={account.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        <ProviderTile provider={account.provider} />
                        <div className="min-w-0 flex-1">
                          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                            <p className="type-headline truncate text-label">{account.displayName || account.email}</p>
                            <Badge tone={account.status === 'connected' || account.status === 'active' ? 'success' : 'warning'}>{account.status}</Badge>
                          </div>
                          <p className="type-footnote mt-0.5 truncate text-label-2">
                            {providerLabel(account.provider)}
                            {account.displayName ? ` · ${account.email}` : ''}
                          </p>
                          <div className="mt-2.5 max-w-sm">
                            <ProgressBar value={percent} tone={percent >= 90 ? 'danger' : percent >= 75 ? 'warning' : 'accent'} label={`${account.email} storage used`} />
                            <p className="type-caption mt-1.5 tabular-nums text-label-2">
                              {formatBytes(account.storageAccount?.usedBytes)} of {storageLimitLabel(account)} used · {availableLabel(account)} free
                              <span className="text-label-3"> · {relativeTime(account.storageAccount?.lastSyncedAt)}</span>
                            </p>
                          </div>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1 pl-[52px] sm:pl-0">
                        <Button variant="ghost" size="sm" onClick={() => sync(account.id)} disabled={syncing} aria-label={`Sync ${account.email}`}>
                          <RefreshCw className={cn('h-4 w-4', syncing && 'animate-spin')} />{syncing ? 'Syncing…' : 'Sync'}
                        </Button>
                        <Button variant="danger" size="sm" onClick={() => setAccountToDisconnect(account)}>Disconnect</Button>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>
        </section>

        {isAdmin && (<>
          {/* Google OAuth */}
          <section>
            <SectionHeader
              title="Google Sign-In & Drive Access"
              description="The OAuth client ChiragDrive uses to talk to Google. Set this up once for the whole workspace."
              actions={hasSecret ? <Badge tone="success"><Check className="h-3 w-3" strokeWidth={3} />Configured</Badge> : <Badge tone="warning">Not configured</Badge>}
            />
            <Card className="overflow-hidden">
              <button
                type="button"
                onClick={() => setShowGoogleHelp(!showGoogleHelp)}
                aria-expanded={showGoogleHelp}
                className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-fill-2"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-tint text-accent"><KeyRound className="h-4 w-4" /></div>
                <div className="min-w-0 flex-1">
                  <p className="type-subhead font-medium text-label">How to get your credentials</p>
                  <p className="type-footnote text-label-2">Six steps in Google Cloud Console, about five minutes.</p>
                </div>
                <ChevronDown className={cn('h-4 w-4 shrink-0 text-label-3 transition-transform duration-300 ease-apple', showGoogleHelp && 'rotate-180')} />
              </button>

              {showGoogleHelp && (
                <ol className="animate-rise grid gap-4 border-t border-separator bg-surface-2 px-4 py-5">
                  {[
                    <>Open <a href="https://console.cloud.google.com" target="_blank" rel="noopener noreferrer" className="font-medium text-accent hover:underline">Google Cloud Console</a> and pick or create a project.</>,
                    <>Enable the <strong className="font-semibold text-label">Google Drive API</strong> for that project.</>,
                    <>Go to <strong className="font-semibold text-label">APIs &amp; Services › Credentials</strong>, then <strong className="font-semibold text-label">Create Credentials › OAuth client ID</strong>.</>,
                    <>Choose <strong className="font-semibold text-label">Web application</strong> as the application type.</>,
                    <>
                      Under <strong className="font-semibold text-label">Authorized redirect URIs</strong>, add this exact URL:
                      <div className="mt-2 flex items-center gap-2 rounded-lg bg-surface py-1.5 pl-3 pr-1.5 shadow-hairline">
                        <code className="min-w-0 flex-1 select-all overflow-x-auto whitespace-nowrap text-[0.75rem] text-label">{googleRedirectUri || defaultRedirectUri}</code>
                        <Button type="button" variant="ghost" size="icon-sm" onClick={copyRedirect} aria-label="Copy redirect URI">
                          {copiedRedirect ? <Check className="h-4 w-4 text-success" /> : <Copy className="h-4 w-4" />}
                        </Button>
                      </div>
                    </>,
                    <>Copy the generated <strong className="font-semibold text-label">Client ID</strong> and <strong className="font-semibold text-label">Client Secret</strong> into the form below and save.</>,
                  ].map((step, index) => (
                    <li key={index} className="flex gap-3">
                      <StepNumber n={index + 1} />
                      <div className="type-callout min-w-0 flex-1 pt-0.5 text-label-2">{step}</div>
                    </li>
                  ))}
                </ol>
              )}

              <form onSubmit={saveGoogleConfig} className="grid gap-4 border-t border-separator p-4 sm:p-5">
                <Field label="Client ID" htmlFor="google-client-id">
                  <Input
                    id="google-client-id"
                    placeholder="1234567890-abc.apps.googleusercontent.com"
                    value={googleClientId}
                    onChange={(e) => setGoogleClientId(e.target.value)}
                    autoComplete="off"
                    spellCheck={false}
                    required
                  />
                </Field>

                <Field
                  label="Client Secret"
                  htmlFor="google-client-secret"
                  hint={hasSecret ? 'A secret is already saved. Leave this empty to keep it.' : undefined}
                >
                  <Input
                    id="google-client-secret"
                    type="password"
                    placeholder={hasSecret ? '••••••••••••••••••••••••' : 'Paste your client secret'}
                    value={googleClientSecret}
                    onChange={(e) => setGoogleClientSecret(e.target.value)}
                    autoComplete="off"
                    required={!hasSecret}
                  />
                </Field>

                <Field label="Redirect URI" htmlFor="google-redirect-uri" hint="Optional. Leave empty to use the default shown as the placeholder.">
                  <Input
                    id="google-redirect-uri"
                    placeholder={defaultRedirectUri}
                    value={googleRedirectUri}
                    onChange={(e) => setGoogleRedirectUri(e.target.value)}
                    spellCheck={false}
                  />
                </Field>

                <div className="flex justify-end pt-1">
                  <Button type="submit" loading={savingGoogleConfig}>
                    {savingGoogleConfig ? 'Saving…' : 'Save Credentials'}
                  </Button>
                </div>
              </form>
            </Card>
          </section>

          {/* Backup & restore */}
          <section>
            <SectionHeader title="Backup & Restore" description="Everything ChiragDrive knows: accounts, folders, file records and settings. Your files themselves stay in your storage." />
            <Card className="overflow-hidden">
              <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-success-tint text-success"><Download className="h-4 w-4" /></div>
                  <div className="min-w-0">
                    <p className="type-subhead font-medium text-label">Download a backup</p>
                    <p className="type-footnote text-label-2">Saves a copy of the current database to this device.</p>
                  </div>
                </div>
                <Button variant="secondary" size="sm" onClick={downloadBackup} loading={downloadingBackup} className="self-start sm:self-auto">
                  {downloadingBackup ? 'Preparing…' : 'Download Backup'}
                </Button>
              </div>
            </Card>

            <Card className="mt-4 overflow-hidden shadow-[0_0_0_0.5px_var(--danger),0_1px_2px_rgba(0,0,0,0.04)]">
              <div className="flex items-start gap-3 bg-danger-tint px-4 py-3">
                <Upload className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
                <div className="min-w-0">
                  <p className="type-subhead font-semibold text-danger">Restore from backup</p>
                  <p className="type-footnote text-label-2">Replaces the entire database (users, connected accounts, folders and settings) and restarts the server. Everyone is signed out. This can’t be undone.</p>
                </div>
              </div>
              <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                <input ref={restoreInputRef} type="file" accept=".db" onChange={handleRestoreFileChange} className="sr-only" id="restore-file" />
                <label htmlFor="restore-file" className="pressable flex min-w-0 flex-1 items-center gap-3 rounded-xl border border-dashed border-separator-strong px-3 py-2.5 hover:bg-fill-2">
                  <FileUp className="h-5 w-5 shrink-0 text-label-3" />
                  <span className="min-w-0 flex-1">
                    <span className="type-subhead block truncate text-label">{restoreFile ? restoreFile.name : 'Choose a backup file…'}</span>
                    <span className="type-caption block text-label-2">{restoreFile ? formatBytes(restoreFile.size) : 'A .db file downloaded from ChiragDrive'}</span>
                  </span>
                </label>
                <Button variant="destructive" onClick={restoreBackup} disabled={!restoreFile} loading={restoringBackup} className="self-end sm:self-auto">
                  {restoringBackup ? 'Restoring…' : 'Restore'}
                </Button>
              </div>
              {restoreMessage && (
                <div className="px-4 pb-4">
                  <Banner tone={restoreSuccess ? 'success' : 'danger'}>{restoreMessage}</Banner>
                </div>
              )}
            </Card>
          </section>
        </>)}
      </div>

      {/* Connect S3: three short steps */}
      <DummyModal open={s3Open} title="Add S3 Storage" description="Works with AWS S3, Cloudflare R2, MinIO, Wasabi, Backblaze B2 and any S3-compatible endpoint." icon={<Database />} onClose={() => setS3Open(false)} className="sm:max-w-lg">
        <div className="mb-5 grid grid-cols-3 gap-2" aria-hidden>
          {S3_STEPS.map((step, index) => (
            <div key={step.title} className="grid gap-1.5">
              <div className={cn('h-1 rounded-full transition-colors duration-300', index <= s3Step ? 'bg-accent' : 'bg-fill')} />
              <span className={cn('type-caption font-medium', index === s3Step ? 'text-label' : 'text-label-3')}>{index + 1}. {step.title}</span>
            </div>
          ))}
        </div>

        <form className="grid gap-4" onSubmit={onS3Submit}>
          <div key={s3Step} className="animate-rise grid gap-4">
            <div>
              <p className="type-headline text-label">{S3_STEPS[s3Step].title}</p>
              <p className="type-footnote text-label-2">{S3_STEPS[s3Step].description}</p>
            </div>

            {s3Step === 0 && (
              <>
                <Field label="Display name" hint="How this account appears in ChiragDrive.">
                  <Input placeholder="Work bucket" value={s3Form.name} onChange={(event) => setS3Form({ ...s3Form, name: event.target.value })} required autoFocus />
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Bucket">
                    <Input placeholder="my-bucket" value={s3Form.bucket} onChange={(event) => setS3Form({ ...s3Form, bucket: event.target.value })} spellCheck={false} required />
                  </Field>
                  <Field label="Region">
                    <Input placeholder="us-east-1" value={s3Form.region} onChange={(event) => setS3Form({ ...s3Form, region: event.target.value })} spellCheck={false} required />
                  </Field>
                </div>
                <Field label="Endpoint URL" hint="Optional. Needed for R2, MinIO, Wasabi, B2 and other non-AWS providers.">
                  <Input placeholder="https://<account>.r2.cloudflarestorage.com" value={s3Form.endpoint} onChange={(event) => setS3Form({ ...s3Form, endpoint: event.target.value })} spellCheck={false} />
                </Field>
              </>
            )}

            {s3Step === 1 && (
              <>
                <Field label="Access key ID">
                  <Input placeholder="AKIA…" value={s3Form.accessKeyId} onChange={(event) => setS3Form({ ...s3Form, accessKeyId: event.target.value })} autoComplete="off" spellCheck={false} required autoFocus />
                </Field>
                <Field label="Secret access key" hint="Stored encrypted. It’s never shown again.">
                  <Input placeholder="Paste your secret key" type="password" value={s3Form.secretAccessKey} onChange={(event) => setS3Form({ ...s3Form, secretAccessKey: event.target.value })} autoComplete="off" required />
                </Field>
              </>
            )}

            {s3Step === 2 && (
              <>
                <Field label="Storage limit (bytes)" hint={quotaPreview ? `About ${quotaPreview}. Uploads stop routing here once it’s full.` : 'Optional. Leave empty to treat this bucket as unlimited.'}>
                  <Input placeholder="e.g. 107374182400 for 100 GB" inputMode="numeric" value={s3Form.quotaBytes} onChange={(event) => setS3Form({ ...s3Form, quotaBytes: event.target.value })} autoFocus />
                </Field>
                <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-fill-2 px-3.5 py-3">
                  <input type="checkbox" className="mt-0.5 h-4 w-4" checked={s3Form.forcePathStyle} onChange={(event) => setS3Form({ ...s3Form, forcePathStyle: event.target.checked })} />
                  <span className="min-w-0">
                    <span className="type-subhead block font-medium text-label">Force path-style URLs</span>
                    <span className="type-footnote block text-label-2">Turn on for MinIO and some self-hosted providers that don’t support bucket subdomains.</span>
                  </span>
                </label>
                <dl className="type-footnote grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-xl bg-fill-2 px-3.5 py-3">
                  <dt className="text-label-2">Name</dt><dd className="truncate text-label">{s3Form.name}</dd>
                  <dt className="text-label-2">Bucket</dt><dd className="truncate text-label">{s3Form.bucket} · {s3Form.region}</dd>
                  <dt className="text-label-2">Endpoint</dt><dd className="truncate text-label">{s3Form.endpoint || 'AWS default'}</dd>
                </dl>
              </>
            )}
          </div>

          <div className="flex items-center justify-between gap-3 pt-2">
            {s3Step > 0 ? (
              <Button variant="ghost" type="button" onClick={() => setS3Step((step) => step - 1)} disabled={connectingS3}>Back</Button>
            ) : (
              <Button variant="ghost" type="button" onClick={() => setS3Open(false)} disabled={connectingS3}>Cancel</Button>
            )}
            <Button type="submit" loading={connectingS3}>
              {isLastS3Step ? (connectingS3 ? 'Connecting…' : 'Connect') : 'Continue'}
            </Button>
          </div>
        </form>
      </DummyModal>

      <DummyModal open={Boolean(accountToDisconnect)} title="Disconnect this account?" description="ChiragDrive will stop using it for uploads. Files already stored there stay in the account, but their records here may no longer open." onClose={() => setAccountToDisconnect(null)}>
        <div className="grid gap-5">
          {accountToDisconnect ? (
            <div className="flex items-center gap-3 rounded-xl bg-fill-2 p-3.5">
              <ProviderTile provider={accountToDisconnect.provider} />
              <div className="min-w-0">
                <p className="type-subhead truncate font-semibold text-label">{accountToDisconnect.email}</p>
                <p className="type-footnote text-label-2">{providerLabel(accountToDisconnect.provider)} · {formatBytes(accountToDisconnect.storageAccount?.usedBytes)} used</p>
              </div>
            </div>
          ) : null}
          <div className="grid gap-2 sm:flex sm:justify-end">
            <Button variant="secondary" onClick={() => setAccountToDisconnect(null)} disabled={Boolean(disconnectingAccountId)}>Cancel</Button>
            <Button variant="destructive" onClick={disconnect} loading={Boolean(disconnectingAccountId)}>{disconnectingAccountId ? null : <Trash2 className="h-4 w-4" />}{disconnectingAccountId ? 'Disconnecting…' : 'Disconnect'}</Button>
          </div>
        </div>
      </DummyModal>
    </>
  )
}
