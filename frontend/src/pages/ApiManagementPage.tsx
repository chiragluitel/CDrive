import { useEffect, useState, type FormEvent } from 'react'
import { AlertTriangle, Check, CheckCircle, Copy, KeyRound, Plus, UploadCloud } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge, Banner, EmptyState, SegmentedControl, Skeleton } from '@/components/ui/feedback'
import { Field, Input } from '@/components/ui/input'
import { DummyModal } from '@/components/drive/DummyModal'
import { MetricCard } from '@/components/drive/MetricCard'
import { PageHeader } from '@/components/drive/PageHeader'
import { API_URL, apiFetch, formatDate } from '@/lib/api'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'

type ApiKey = { id: string; name: string; keyPrefix: string; scopes: string[]; status: string; lastUsedAt: string | null; expiresAt: string | null; revokedAt: string | null; createdAt: string }

const curlExample = `curl -X POST "${API_URL}/api/v1/uploads" \\
  -H "Authorization: Bearer 9d_live_xxx" \\
  -F 'filesMeta=[{"fieldName":"file-0","fileName":"hello.txt","mimeType":"text/plain","sizeBytes":"12"}]' \\
  -F "file-0=@hello.txt;type=text/plain"`

const jsExample = `const form = new FormData()
form.append('filesMeta', JSON.stringify([
  { fieldName: 'file-0', fileName: file.name, mimeType: file.type, sizeBytes: String(file.size) },
]))
form.append('file-0', file)

await fetch('${API_URL}/api/v1/uploads', {
  method: 'POST',
  headers: { Authorization: 'Bearer 9d_live_xxx' },
  body: form,
})`

/** Copy button that briefly turns into a checkmark. */
function CopyButton({ onCopy, label = 'Copy', variant = 'ghost' }: { onCopy: () => Promise<boolean>; label?: string; variant?: 'ghost' | 'default' | 'secondary' }) {
  const [copied, setCopied] = useState(false)
  return (
    <Button
      type="button"
      variant={variant}
      size="sm"
      onClick={() => onCopy().then((ok) => {
        if (!ok) return
        setCopied(true)
        window.setTimeout(() => setCopied(false), 1600)
      })}
    >
      {copied ? <Check className={cn('h-4 w-4', variant === 'ghost' && 'text-success')} /> : <Copy className="h-4 w-4" />}
      {copied ? 'Copied' : label}
    </Button>
  )
}

function CodeBlock({ children, className }: { children: string; className?: string }) {
  return (
    <pre className={cn('max-h-80 max-w-full overflow-auto rounded-xl bg-fill-2 p-4 font-mono text-[0.75rem] leading-relaxed text-label shadow-hairline', className)}>{children}</pre>
  )
}

export function ApiManagementPage() {
  const [apiKeys, setApiKeys] = useState<ApiKey[]>([])
  const [loaded, setLoaded] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)
  const [keyName, setKeyName] = useState('')
  const [secret, setSecret] = useState('')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const [keyToRevoke, setKeyToRevoke] = useState<ApiKey | null>(null)
  const [revoking, setRevoking] = useState(false)
  const [example, setExample] = useState<'curl' | 'js'>('curl')

  async function load() {
    const data = await apiFetch<{ apiKeys: ApiKey[] }>('/api-keys')
    setApiKeys(data.apiKeys)
  }

  useEffect(() => {
    load()
      .catch((error) => setMessage(error instanceof Error ? error.message : 'Failed to load API keys'))
      .finally(() => setLoaded(true))
  }, [])

  async function createKey(event: FormEvent) {
    event.preventDefault()
    setLoading(true)
    setMessage('')
    try {
      const data = await apiFetch<{ apiKey: ApiKey; secret: string }>('/api-keys', { method: 'POST', body: JSON.stringify({ name: keyName }) })
      setSecret(data.secret)
      setKeyName('')
      setCreateOpen(false)
      toast('API key created')
      await load()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Failed to create API key')
    } finally {
      setLoading(false)
    }
  }

  async function revokeKey(id: string) {
    await apiFetch(`/api-keys/${id}`, { method: 'DELETE' })
    await load()
  }

  async function confirmRevoke() {
    if (!keyToRevoke) return
    setRevoking(true)
    try {
      await revokeKey(keyToRevoke.id)
      toast('API key revoked')
      setKeyToRevoke(null)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Failed to revoke API key')
      setKeyToRevoke(null)
    } finally {
      setRevoking(false)
    }
  }

  function copy(value: string) {
    return navigator.clipboard.writeText(value)
      .then(() => {
        toast('Copied to clipboard')
        return true
      })
      .catch(() => {
        setMessage('Failed to copy.')
        return false
      })
  }

  const activeKeys = apiKeys.filter((apiKey) => apiKey.status === 'active').length
  const usedKeys = apiKeys.filter((apiKey) => apiKey.lastUsedAt).length

  return (
    <>
      <PageHeader
        title="API Keys"
        description="Upload files to ChiragDrive from scripts, CI jobs and other apps."
        actions={<Button onClick={() => setCreateOpen(true)}><Plus className="h-4 w-4" />New API Key</Button>}
      />

      {message ? <Banner tone="danger" className="mt-6" onDismiss={() => setMessage('')}>{message}</Banner> : null}

      {secret ? (
        <Card className="animate-materialize mt-6 overflow-hidden shadow-raised">
          <div className="flex items-start gap-3 bg-warning-tint px-5 py-3.5">
            <AlertTriangle className="mt-0.5 h-[18px] w-[18px] shrink-0 text-warning" />
            <div className="min-w-0">
              <p className="type-subhead font-semibold text-label">Save this key now. You won’t be able to see it again.</p>
              <p className="type-footnote text-label-2">Only a hash is stored. If you lose it, revoke it and create a new one.</p>
            </div>
          </div>
          <div className="grid gap-3 p-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
            <code className="block min-w-0 select-all overflow-x-auto whitespace-nowrap rounded-xl bg-fill-2 px-4 py-3 font-mono text-[0.8125rem] text-label shadow-hairline">{secret}</code>
            <div className="flex gap-2">
              <CopyButton variant="default" label="Copy Key" onCopy={() => copy(secret)} />
              <Button variant="secondary" size="sm" onClick={() => setSecret('')}>Done</Button>
            </div>
          </div>
        </Card>
      ) : null}

      <div className="mt-8 grid gap-3 sm:grid-cols-3">
        <MetricCard label="Active keys" value={loaded ? activeKeys : '—'} icon={KeyRound} />
        <MetricCard label="Keys used at least once" value={loaded ? usedKeys : '—'} icon={CheckCircle} />
        <MetricCard label="Upload endpoint" value="1" icon={UploadCloud} detail="POST /api/v1/uploads" />
      </div>

      <section className="mt-10">
        <div className="mb-3 px-1">
          <h2 className="type-title-3 text-label">Your Keys</h2>
          <p className="type-subhead mt-0.5 text-label-2">Keys can only upload files. Raw secrets are never stored.</p>
        </div>
        <Card className="overflow-hidden">
          {!loaded ? (
            <div className="divide-y divide-separator">
              {[0, 1].map((i) => (
                <div key={i} className="flex items-center gap-3 p-4">
                  <Skeleton className="h-9 w-9 rounded-[10px]" />
                  <div className="flex-1 space-y-2"><Skeleton className="h-3.5 w-40" /><Skeleton className="h-2.5 w-64" /></div>
                </div>
              ))}
            </div>
          ) : apiKeys.length === 0 ? (
            <EmptyState
              icon={<KeyRound />}
              title="No API keys yet"
              description="Create a key, copy it once, then use the examples below to upload."
              action={<Button onClick={() => setCreateOpen(true)}><Plus className="h-4 w-4" />New API Key</Button>}
            />
          ) : (
            <ul className="divide-y divide-separator">
              {apiKeys.map((apiKey) => {
                const active = apiKey.status === 'active'
                return (
                  <li key={apiKey.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <div className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px]', active ? 'bg-accent-tint text-accent' : 'bg-fill text-label-3')}>
                        <KeyRound className="h-[18px] w-[18px]" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex min-w-0 flex-wrap items-center gap-2">
                          <p className={cn('type-headline min-w-0 break-words', active ? 'text-label' : 'text-label-2')}>{apiKey.name}</p>
                          <Badge tone={active ? 'success' : 'neutral'}>{apiKey.status}</Badge>
                        </div>
                        <p className="type-footnote mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-label-2">
                          <span className="font-mono text-label">{apiKey.keyPrefix}…</span>
                          <span>Created {formatDate(apiKey.createdAt)}</span>
                          <span>{apiKey.lastUsedAt ? `Last used ${formatDate(apiKey.lastUsedAt)}` : 'Never used'}</span>
                          <span>Scope: {apiKey.scopes.join(', ')}</span>
                        </p>
                      </div>
                    </div>
                    <Button className="self-end sm:self-auto" variant="danger" size="sm" onClick={() => setKeyToRevoke(apiKey)} disabled={apiKey.status === 'revoked'}>
                      {apiKey.status === 'revoked' ? 'Revoked' : 'Revoke'}
                    </Button>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>
      </section>

      <section className="mt-10">
        <div className="mb-3 px-1">
          <h2 className="type-title-3 text-label">Upload API</h2>
          <p className="type-subhead mt-0.5 text-label-2">Multipart uploads use the same storage routing as the dashboard.</p>
        </div>
        <Card className="overflow-hidden">
          <div className="divide-y divide-separator">
            <div className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:p-5">
              <div className="min-w-0 flex-1">
                <p className="type-footnote font-medium text-label-2">Endpoint</p>
                <code className="mt-1 block min-w-0 overflow-x-auto whitespace-nowrap font-mono text-[0.8125rem] text-label">
                  <Badge tone="accent" className="mr-2 font-mono">POST</Badge>{API_URL}/api/v1/uploads
                </code>
              </div>
              <CopyButton onCopy={() => copy(`${API_URL}/api/v1/uploads`)} />
            </div>
            <div className="p-4 sm:p-5">
              <p className="type-footnote font-medium text-label-2">Auth header</p>
              <code className="mt-1 block min-w-0 overflow-x-auto whitespace-nowrap font-mono text-[0.8125rem] text-label">Authorization: Bearer 9d_live_xxx</code>
            </div>
            <div className="p-4 sm:p-5">
              <div className="mb-3 flex items-center justify-between gap-3">
                <SegmentedControl<'curl' | 'js'>
                  aria-label="Example language"
                  size="sm"
                  value={example}
                  onChange={setExample}
                  options={[{ value: 'curl', label: 'cURL' }, { value: 'js', label: 'JavaScript' }]}
                />
                <CopyButton onCopy={() => copy(example === 'curl' ? curlExample : jsExample)} />
              </div>
              <CodeBlock key={example} className="animate-fade">{example === 'curl' ? curlExample : jsExample}</CodeBlock>
            </div>
          </div>
        </Card>
      </section>

      <DummyModal open={createOpen} title="New API Key" description="Keys can upload files through the public API. Give it a name you’ll recognise later." icon={<KeyRound />} onClose={() => setCreateOpen(false)}>
        <form className="grid gap-5" onSubmit={createKey}>
          <Field label="Name" hint="For example: Backup script, GitHub Actions, Laptop.">
            <Input placeholder="Key name" value={keyName} onChange={(event) => setKeyName(event.target.value)} required autoFocus />
          </Field>
          <div className="grid gap-2 sm:flex sm:justify-end">
            <Button variant="secondary" type="button" onClick={() => setCreateOpen(false)} disabled={loading}>Cancel</Button>
            <Button type="submit" loading={loading}>{loading ? 'Creating…' : 'Create Key'}</Button>
          </div>
        </form>
      </DummyModal>

      <DummyModal open={Boolean(keyToRevoke)} title="Revoke this key?" description="Anything using it will stop being able to upload immediately. This can’t be undone." onClose={() => setKeyToRevoke(null)}>
        <div className="grid gap-5">
          {keyToRevoke ? (
            <div className="flex items-center gap-3 rounded-xl bg-fill-2 p-3.5">
              <KeyRound className="h-5 w-5 shrink-0 text-label-2" />
              <div className="min-w-0">
                <p className="type-subhead truncate font-semibold text-label">{keyToRevoke.name}</p>
                <p className="type-footnote font-mono text-label-2">{keyToRevoke.keyPrefix}…</p>
              </div>
            </div>
          ) : null}
          <div className="grid gap-2 sm:flex sm:justify-end">
            <Button variant="secondary" onClick={() => setKeyToRevoke(null)} disabled={revoking}>Cancel</Button>
            <Button variant="destructive" onClick={confirmRevoke} loading={revoking}>{revoking ? 'Revoking…' : 'Revoke Key'}</Button>
          </div>
        </div>
      </DummyModal>
    </>
  )
}
