import { type FormEvent, type ReactNode, useEffect, useRef, useState } from 'react'
import { Outlet, useOutletContext, NavLink, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import {
  AlertCircle,
  Archive,
  Braces,
  Clock,
  CheckCircle2,
  ChevronDown,
  ChevronsUpDown,
  CloudUpload,
  Folder,
  Gauge,
  History,
  Info,
  LogOut,
  Menu,
  Moon,
  Search,
  Settings,
  Share2,
  SlidersHorizontal,
  Star,
  Sun,
  Trash2,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { BrandLogo } from '@/components/drive/BrandLogo'
import { Badge, ProgressBar } from '@/components/ui/feedback'
import { Field, Input, Select } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { apiFetch, formatBytes } from '@/lib/api'
import { useUpload } from '@/context/UploadContext'
import { clearAuthSession, getStoredUser, updateStoredUser, type AuthUser } from '@/lib/auth'
import { getGravatarUrl } from '@/lib/gravatar'
import { cn } from '@/lib/utils'

type NavItem = { label: string; icon: typeof Folder; href: string; disabled?: boolean }

const navSections: { title?: string; items: NavItem[] }[] = [
  {
    items: [
      { label: 'All Files', icon: Folder, href: '/all-files' },
      { label: 'Recent', icon: Clock, href: '/recent' },
      { label: 'Starred', icon: Star, href: '/starred' },
      { label: 'Shared', icon: Share2, href: '/shared' },
      { label: 'Archived', icon: Archive, href: '/archived' },
      { label: 'Recycle Bin', icon: Trash2, href: '/trash' },
    ],
  },
  {
    title: 'Storage',
    items: [{ label: 'Quota Tracker', icon: Gauge, href: '/quota' }],
  },
  {
    title: 'Workspace',
    items: [
      { label: 'Activity Log', icon: History, href: '/activity' },
      { label: 'API Keys', icon: Braces, href: '/api' },
      { label: 'Settings', icon: Settings, href: '/settings' },
    ],
  },
]

type StorageSummary = {
  totalBytes: string
  usedBytes: string
  availableBytes: string
}

type StorageBreakdown = {
  photo: string
  video: string
  document: string
}

/** Closes a popover on outside pointer-down or Escape. */
function useDismiss(open: boolean, onDismiss: () => void, ref: React.RefObject<HTMLElement | null>) {
  const handler = useRef(onDismiss)
  handler.current = onDismiss
  useEffect(() => {
    if (!open) return
    function onPointer(event: PointerEvent) {
      if (ref.current && !ref.current.contains(event.target as Node)) handler.current()
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') handler.current()
    }
    document.addEventListener('pointerdown', onPointer)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      window.removeEventListener('keydown', onKey)
    }
  }, [open, ref])
}

function Avatar({ user, size = 'md' }: { user: AuthUser | null; size?: 'sm' | 'md' }) {
  const [url, setUrl] = useState('')
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    setFailed(false)
    getGravatarUrl(user?.email, 64).then(setUrl).catch(() => setUrl(''))
  }, [user?.email])
  const dimension = size === 'sm' ? 'h-7 w-7 text-[0.6875rem]' : 'h-8 w-8 text-xs'
  if (!url || failed) {
    return (
      <div className={cn('flex shrink-0 items-center justify-center rounded-full bg-gradient-to-b from-[#a1a1a6] to-[#7c7c80] font-semibold text-white', dimension)}>
        {(user?.name ?? user?.email ?? 'U').trim().charAt(0).toUpperCase()}
      </div>
    )
  }
  return <img src={url} alt="" className={cn('shrink-0 rounded-full object-cover shadow-hairline', dimension)} onError={() => setFailed(true)} />
}

function StorageMeter({ storage, breakdown }: { storage: StorageSummary | null; breakdown: StorageBreakdown }) {
  const total = Number(storage?.totalBytes ?? 0)
  const used = Number(storage?.usedBytes ?? 0)
  const segments = [
    { label: 'Photos', bytes: Number(breakdown.photo), color: 'bg-cat-photo' },
    { label: 'Videos', bytes: Number(breakdown.video), color: 'bg-cat-video' },
    { label: 'Documents', bytes: Number(breakdown.document), color: 'bg-cat-doc' },
  ]
  const known = segments.reduce((sum, s) => sum + s.bytes, 0)
  const other = Math.max(0, used - known)
  const pct = (bytes: number) => (total > 0 ? Math.min(100, (bytes / total) * 100) : 0)

  return (
    <div className="rounded-xl px-2.5 py-3">
      <div className="flex items-baseline justify-between gap-2">
        <span className="type-footnote font-semibold text-label">Storage</span>
        {storage ? (
          <span className="type-caption tabular-nums text-label-2">{formatBytes(storage.usedBytes)} of {formatBytes(storage.totalBytes)}</span>
        ) : (
          <span className="h-3 w-16 animate-shimmer rounded bg-fill" />
        )}
      </div>
      <div className="mt-2 flex h-1.5 w-full gap-px overflow-hidden rounded-full bg-cat-free" role="img" aria-label={`${formatBytes(storage?.usedBytes)} used of ${formatBytes(storage?.totalBytes)}`}>
        {segments.map((s) => (
          <span key={s.label} className={cn('h-full transition-[width] duration-700 ease-apple', s.color)} style={{ width: `${pct(s.bytes)}%` }} />
        ))}
        <span className="h-full bg-label-3 transition-[width] duration-700 ease-apple" style={{ width: `${pct(other)}%` }} />
      </div>
      <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1">
        {segments.map((s) => (
          <span key={s.label} className="type-caption flex min-w-0 items-center gap-1.5 text-label-2">
            <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', s.color)} />
            <span className="truncate">{s.label}</span>
            <span className="ml-auto tabular-nums text-label-3">{formatBytes(String(s.bytes))}</span>
          </span>
        ))}
        <span className="type-caption flex min-w-0 items-center gap-1.5 text-label-2">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-cat-free shadow-hairline" />
          <span className="truncate">Free</span>
          <span className="ml-auto tabular-nums text-label-3">{formatBytes(storage?.availableBytes)}</span>
        </span>
      </div>
    </div>
  )
}

function AccountMenu({ user, onLogout, onNavigate }: { user: AuthUser | null; onLogout: () => void; onNavigate?: () => void }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()
  useDismiss(open, () => setOpen(false), ref)

  return (
    <div ref={ref} className="relative">
      {open ? (
        <div role="menu" className="animate-popover material-thick absolute inset-x-0 bottom-full mb-2 origin-bottom overflow-hidden rounded-xl p-1 shadow-float">
          <div className="px-2.5 pb-2 pt-1.5">
            <p className="type-subhead truncate font-semibold text-label">{user?.name ?? 'User'}</p>
            <p className="type-footnote truncate text-label-2">{user?.email}</p>
          </div>
          <div className="mx-1.5 my-1 h-px bg-separator" />
          <button role="menuitem" type="button" onClick={() => { setOpen(false); onNavigate?.(); navigate('/settings') }} className="type-subhead flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-label hover:bg-accent hover:text-on-accent">
            <Settings className="h-4 w-4" />Settings
          </button>
          <button role="menuitem" type="button" onClick={() => { setOpen(false); onLogout() }} className="type-subhead flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-danger hover:bg-danger hover:text-white">
            <LogOut className="h-4 w-4" />Sign Out
          </button>
        </div>
      ) : null}
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={cn('pressable flex w-full items-center gap-2.5 rounded-xl px-2 py-2 text-left hover:bg-fill-2', open && 'bg-fill-2')}
      >
        <Avatar user={user} />
        <div className="min-w-0 flex-1">
          <p className="type-subhead truncate font-semibold leading-tight text-label">{user?.name ?? 'User'}</p>
          <p className="type-caption truncate text-label-2">{user?.email ?? 'Loading…'}</p>
        </div>
        <ChevronsUpDown className="h-4 w-4 shrink-0 text-label-3" />
      </button>
    </div>
  )
}

function Sidebar({ onNavigate, user, storage, breakdown, onLogout }: { onNavigate?: () => void; user: AuthUser | null; storage: StorageSummary | null; breakdown: StorageBreakdown; onLogout: () => void }) {
  return (
    <aside className="material-sidebar flex h-full w-[248px] flex-col border-r border-separator">
      <div className="flex h-14 shrink-0 items-center gap-2.5 px-5">
        <BrandLogo className="h-7 w-7" />
        <span className="text-[1.0625rem] font-semibold tracking-[-0.018em] text-label">ChiragDrive</span>
      </div>

      <nav className="min-h-0 flex-1 overflow-y-auto px-3 pb-3" aria-label="Main">
        {navSections.map((section, index) => (
          <div key={section.title ?? index} className={cn(index > 0 && 'mt-5')}>
            {section.title ? <p className="type-caption mb-1 px-2.5 font-semibold text-label-3">{section.title}</p> : null}
            <ul className="grid gap-px">
              {section.items.map((item) => (
                <li key={item.label}>
                  {item.disabled ? (
                    <span className="type-subhead flex h-8 cursor-not-allowed items-center gap-2.5 rounded-lg px-2.5 text-label-3" aria-disabled>
                      <item.icon className="h-[17px] w-[17px]" />
                      {item.label}
                      <Badge className="ml-auto">Soon</Badge>
                    </span>
                  ) : (
                    <NavLink
                      to={item.href}
                      onClick={onNavigate}
                      className={({ isActive }) => cn(
                        'type-subhead flex h-8 items-center gap-2.5 rounded-lg px-2.5 font-medium transition-colors duration-150',
                        isActive ? 'bg-accent-tint text-accent' : 'text-label hover:bg-fill-2',
                      )}
                    >
                      {({ isActive }) => (
                        <>
                          <item.icon className={cn('h-[17px] w-[17px]', isActive ? 'text-accent' : 'text-label-2')} strokeWidth={isActive ? 2.25 : 2} />
                          {item.label}
                        </>
                      )}
                    </NavLink>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="shrink-0 border-t border-separator px-3 pb-3 pt-1">
        <StorageMeter storage={storage} breakdown={breakdown} />
        <AccountMenu user={user} onLogout={onLogout} onNavigate={onNavigate} />
      </div>
    </aside>
  )
}

function SystemInfoPopover({ storage }: { storage: any }) {
  const activeGoogle = storage?.accounts?.filter((a: any) => a.provider === 'google_drive' && a.status === 'connected') ?? []

  return (
    <div className="animate-popover material-thick absolute right-0 top-11 z-50 w-[min(calc(100vw-2rem),21rem)] origin-top-right overflow-hidden rounded-2xl shadow-float">
      <div className="px-4 pb-3 pt-4">
        <p className="type-headline text-label">About this workspace</p>
        <p className="type-footnote mt-0.5 text-label-2">How your files are stored.</p>
      </div>
      <div className="max-h-96 space-y-4 overflow-y-auto px-4 pb-4">
        <section>
          <p className="type-eyebrow text-label-3">Connections</p>
          <div className="mt-2 flex items-center justify-between rounded-xl bg-fill-2 px-3 py-2.5">
            <span className="type-subhead text-label">Google Drive accounts</span>
            <Badge tone={activeGoogle.length > 0 ? 'success' : 'warning'}>{activeGoogle.length} connected</Badge>
          </div>
          {activeGoogle.map((acc: any) => (
            <p key={acc.id} className="type-footnote mt-1.5 truncate px-3 text-label-2">{acc.email}</p>
          ))}
        </section>
        <section>
          <p className="type-eyebrow text-label-3">Storage engine</p>
          <dl className="type-subhead mt-2 divide-y divide-separator rounded-xl bg-fill-2">
            <div className="flex justify-between gap-3 px-3 py-2"><dt className="text-label-2">Database</dt><dd className="text-label">MySQL</dd></div>
            <div className="flex justify-between gap-3 px-3 py-2"><dt className="text-label-2">Drive folder</dt><dd className="font-mono text-[0.8125rem] text-label">ChiragDrive</dd></div>
            <div className="flex justify-between gap-3 px-3 py-2"><dt className="text-label-2">Max upload</dt><dd className="text-label">5 GB per stream</dd></div>
          </dl>
        </section>
        <section>
          <p className="type-eyebrow text-label-3">Good to know</p>
          <ul className="type-footnote mt-2 space-y-1.5 text-label-2">
            <li className="flex gap-2"><span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-label-3" />Folders are organised in ChiragDrive only; Drive keeps files flat.</li>
            <li className="flex gap-2"><span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-label-3" />Files upload straight to your connected storage, never to this server's disk.</li>
            <li className="flex gap-2"><span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-label-3" />Use Sync Drive to pull in changes made directly in Google Drive.</li>
          </ul>
        </section>
      </div>
    </div>
  )
}

type ConnectedAccount = {
  id: string
  email: string
  provider: string
}

export type DriveLayoutContext = {
  setHeaderActions: (actions: ReactNode) => void
}

export function useDriveLayoutActions() {
  return useOutletContext<DriveLayoutContext>()
}

export function DriveLayout() {
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [searchValue, setSearchValue] = useState(searchParams.get('q') ?? '')
  const [user, setUser] = useState<AuthUser | null>(getStoredUser())
  const [storage, setStorage] = useState<StorageSummary | null>(null)
  const [breakdown, setBreakdown] = useState<StorageBreakdown>({ photo: '0', video: '0', document: '0' })
  const [infoOpen, setInfoOpen] = useState(false)
  const [headerActions, setHeaderActions] = useState<ReactNode>(null)
  const { uploadProgress, setUploadProgress, retryFailedUpload } = useUpload()
  const [uploadProgressCollapsed, setUploadProgressCollapsed] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const filtersRef = useRef<HTMLDivElement>(null)
  const infoRef = useRef<HTMLDivElement>(null)
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('chiragdrive:theme')
    if (saved === 'light' || saved === 'dark') return saved
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  })

  // Advanced search states
  const [accounts, setAccounts] = useState<ConnectedAccount[]>([])
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [filterKind, setFilterKind] = useState(searchParams.get('kind') ?? '')
  const [filterAccountId, setFilterAccountId] = useState(searchParams.get('accountId') ?? '')
  const [filterMinSize, setFilterMinSize] = useState(() => {
    const min = searchParams.get('minSize')
    return min ? String(Math.round(Number(min) / (1024 * 1024))) : ''
  })
  const [filterMaxSize, setFilterMaxSize] = useState(() => {
    const max = searchParams.get('maxSize')
    return max ? String(Math.round(Number(max) / (1024 * 1024))) : ''
  })
  const [filterStartDate, setFilterStartDate] = useState(() => {
    const raw = searchParams.get('startDate')
    return raw ? raw.split('T')[0] : ''
  })
  const [filterEndDate, setFilterEndDate] = useState(() => {
    const raw = searchParams.get('endDate')
    return raw ? raw.split('T')[0] : ''
  })

  const activeFilterCount = ['kind', 'accountId', 'minSize', 'maxSize', 'startDate', 'endDate'].filter((key) => searchParams.get(key)).length

  useDismiss(filtersOpen, () => setFiltersOpen(false), filtersRef)
  useDismiss(infoOpen, () => setInfoOpen(false), infoRef)

  useEffect(() => {
    const root = document.documentElement
    if (theme === 'dark') {
      root.classList.add('dark')
      root.classList.remove('light')
    } else {
      root.classList.add('light')
      root.classList.remove('dark')
    }
    localStorage.setItem('chiragdrive:theme', theme)
  }, [theme])

  function toggleTheme() {
    const root = document.documentElement
    root.classList.add('theme-transition')
    window.setTimeout(() => root.classList.remove('theme-transition'), 320)
    setTheme((t) => (t === 'light' ? 'dark' : 'light'))
  }

  async function loadSidebarStats() {
    await Promise.all([
      apiFetch<StorageSummary>('/storage/summary').then(setStorage),
      apiFetch<StorageBreakdown>('/storage/breakdown').then(setBreakdown),
    ])
  }

  async function loadConnectedAccounts() {
    try {
      const data = await apiFetch<{ accounts: ConnectedAccount[] }>('/connected-accounts')
      setAccounts(data.accounts)
    } catch (e) {
      console.error('Failed to load accounts for filter dropdown', e)
    }
  }

  useEffect(() => {
    setSearchValue(searchParams.get('q') ?? '')
    setFilterKind(searchParams.get('kind') ?? '')
    setFilterAccountId(searchParams.get('accountId') ?? '')
    setFilterMinSize(() => {
      const min = searchParams.get('minSize')
      return min ? String(Math.round(Number(min) / (1024 * 1024))) : ''
    })
    setFilterMaxSize(() => {
      const max = searchParams.get('maxSize')
      return max ? String(Math.round(Number(max) / (1024 * 1024))) : ''
    })

    const rawStart = searchParams.get('startDate')
    setFilterStartDate(rawStart ? rawStart.split('T')[0] : '')

    const rawEnd = searchParams.get('endDate')
    setFilterEndDate(rawEnd ? rawEnd.split('T')[0] : '')
  }, [searchParams])

  async function logout() {
    await apiFetch('/auth/logout', { method: 'POST' }).catch(() => undefined)
    clearAuthSession()
    navigate('/login')
  }

  function applyFilters() {
    const nextParams = new URLSearchParams()
    const activeFolderId = searchParams.get('folderId')
    if (activeFolderId && location.pathname === '/all-files') {
      nextParams.set('folderId', activeFolderId)
    }

    const q = searchValue.trim()
    if (q) nextParams.set('q', q)

    if (filterKind) nextParams.set('kind', filterKind)
    if (filterAccountId) nextParams.set('accountId', filterAccountId)

    if (filterMinSize) {
      const bytes = Number(filterMinSize) * 1024 * 1024
      if (!isNaN(bytes)) nextParams.set('minSize', String(bytes))
    }
    if (filterMaxSize) {
      const bytes = Number(filterMaxSize) * 1024 * 1024
      if (!isNaN(bytes)) nextParams.set('maxSize', String(bytes))
    }

    if (filterStartDate) {
      nextParams.set('startDate', new Date(filterStartDate).toISOString())
    }
    if (filterEndDate) {
      nextParams.set('endDate', new Date(filterEndDate).toISOString())
    }

    setFiltersOpen(false)
    navigate({ pathname: '/all-files', search: nextParams.toString() })
  }

  function clearFilters() {
    setFilterKind('')
    setFilterAccountId('')
    setFilterMinSize('')
    setFilterMaxSize('')
    setFilterStartDate('')
    setFilterEndDate('')
    setFiltersOpen(false)

    const nextParams = new URLSearchParams()
    const activeFolderId = searchParams.get('folderId')
    if (activeFolderId && location.pathname === '/all-files') {
      nextParams.set('folderId', activeFolderId)
    }
    const q = searchValue.trim()
    if (q) nextParams.set('q', q)

    navigate({ pathname: '/all-files', search: nextParams.toString() })
  }

  function searchFiles(event: FormEvent) {
    event.preventDefault()
    applyFilters()
  }

  useEffect(() => {
    apiFetch<{ user: AuthUser }>('/auth/me')
      .then((data) => {
        setUser(data.user)
        updateStoredUser(data.user)
      })
      .catch(() => undefined)
    loadSidebarStats().catch(() => undefined)
    loadConnectedAccounts().catch(() => undefined)
    window.addEventListener('chiragdrive:storage-changed', loadSidebarStats)
    return () => window.removeEventListener('chiragdrive:storage-changed', loadSidebarStats)
  }, [])

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setSidebarOpen(false)
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        searchInputRef.current?.focus()
        searchInputRef.current?.select()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Scroll-edge effect: the toolbar only becomes a material once content slides under it.
  // Desktop scrolls the content column; phones scroll the window.
  useEffect(() => {
    setScrolled(false)
    function onWindowScroll() {
      setScrolled(window.scrollY > 4)
    }
    window.addEventListener('scroll', onWindowScroll, { passive: true })
    return () => window.removeEventListener('scroll', onWindowScroll)
  }, [location.pathname])

  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
  const uploadFailed = uploadProgress.status === 'error' || uploadProgress.status === 'partial'
  const uploadDone = uploadProgress.status === 'done'
  const filesDone = uploadProgress.files.filter((f) => f.status === 'done').length

  const iconButton = 'pressable relative flex h-9 w-9 items-center justify-center rounded-[10px] text-label-2 hover:bg-fill-2 hover:text-label'

  const searchField = (
    <div ref={filtersRef} className="relative w-full min-w-0">
      <form onSubmit={searchFiles} className="relative w-full" role="search">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-label-3" />
        <input
          ref={searchInputRef}
          value={searchValue}
          onChange={(event) => setSearchValue(event.target.value)}
          placeholder="Search files"
          aria-label="Search files"
          className="field h-9 rounded-[10px] border-transparent bg-fill pl-9 pr-20"
        />
        <div className="absolute right-1 top-1/2 flex -translate-y-1/2 items-center gap-1">
          {!searchValue ? (
            <kbd className="type-caption pointer-events-none hidden rounded-md bg-surface/70 px-1.5 py-0.5 font-sans font-medium text-label-3 shadow-hairline sm:inline-block">{isMac ? '⌘K' : 'Ctrl K'}</kbd>
          ) : null}
          <button
            type="button"
            onClick={() => setFiltersOpen((v) => !v)}
            aria-label="Search filters"
            aria-expanded={filtersOpen}
            className={cn('pressable relative flex h-7 w-7 items-center justify-center rounded-md transition-colors', filtersOpen || activeFilterCount ? 'bg-accent-tint text-accent' : 'text-label-2 hover:bg-fill-2 hover:text-label')}
          >
            <SlidersHorizontal className="h-4 w-4" />
            {activeFilterCount ? <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[0.625rem] font-bold text-on-accent">{activeFilterCount}</span> : null}
          </button>
        </div>
      </form>

      {filtersOpen && (
        <div className="animate-popover material-thick absolute left-0 right-0 top-11 z-50 origin-top rounded-2xl shadow-float sm:right-auto sm:w-[30rem]">
          <div className="flex items-center justify-between px-5 pb-2 pt-4">
            <div>
              <p className="type-headline text-label">Filters</p>
              <p className="type-footnote text-label-2">Narrow results across every account.</p>
            </div>
            <Button variant="plain" size="sm" type="button" onClick={clearFilters}>Reset</Button>
          </div>

          <div className="grid gap-4 px-5 py-3 sm:grid-cols-2">
            <Field label="Kind">
              <Select value={filterKind} onChange={(e) => setFilterKind(e.target.value)}>
                <option value="">Any kind</option>
                <option value="image">Image</option>
                <option value="video">Video</option>
                <option value="pdf">PDF</option>
                <option value="doc">Document</option>
                <option value="archive">Archive</option>
              </Select>
            </Field>

            <Field label="Account">
              <Select value={filterAccountId} onChange={(e) => setFilterAccountId(e.target.value)}>
                <option value="">All accounts</option>
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>{acc.email} ({acc.provider === 's3' ? 'S3' : 'Google Drive'})</option>
                ))}
              </Select>
            </Field>

            <Field label="Size (MB)">
              <div className="flex items-center gap-2">
                <Input type="number" inputMode="numeric" placeholder="Min" value={filterMinSize} onChange={(e) => setFilterMinSize(e.target.value)} />
                <span className="type-footnote text-label-3">–</span>
                <Input type="number" inputMode="numeric" placeholder="Max" value={filterMaxSize} onChange={(e) => setFilterMaxSize(e.target.value)} />
              </div>
            </Field>

            <Field label="Date added">
              <div className="flex items-center gap-2">
                <Input type="date" aria-label="From date" value={filterStartDate} onChange={(e) => setFilterStartDate(e.target.value)} className="px-2.5" />
                <span className="type-footnote text-label-3">–</span>
                <Input type="date" aria-label="To date" value={filterEndDate} onChange={(e) => setFilterEndDate(e.target.value)} className="px-2.5" />
              </div>
            </Field>
          </div>

          <div className="flex justify-end gap-2 px-5 pb-4 pt-2">
            <Button variant="secondary" size="sm" type="button" onClick={() => setFiltersOpen(false)}>Cancel</Button>
            <Button size="sm" type="button" onClick={applyFilters}>Show Results</Button>
          </div>
        </div>
      )}
    </div>
  )

  const toolbarButtons = (
    <div ref={infoRef} className="relative flex shrink-0 items-center gap-0.5">
      <button type="button" className={iconButton} aria-label={theme === 'light' ? 'Switch to dark appearance' : 'Switch to light appearance'} title={theme === 'light' ? 'Dark appearance' : 'Light appearance'} onClick={toggleTheme}>
        {theme === 'light' ? <Moon className="h-[18px] w-[18px]" /> : <Sun className="h-[18px] w-[18px]" />}
      </button>
      <button type="button" className={cn(iconButton, infoOpen && 'bg-fill-2 text-label')} aria-label="About this workspace" title="About this workspace" aria-expanded={infoOpen} onClick={() => setInfoOpen((v) => !v)}>
        <Info className="h-[18px] w-[18px]" />
      </button>
      {infoOpen ? <SystemInfoPopover storage={storage} /> : null}
    </div>
  )

  return (
    <main className="min-h-dvh w-full overflow-x-hidden bg-canvas">
      <div className="flex min-h-dvh w-full lg:h-dvh lg:overflow-hidden">
        <div className="hidden lg:block lg:h-dvh lg:shrink-0">
          <Sidebar user={user} storage={storage} breakdown={breakdown} onLogout={logout} />
        </div>

        {/* Mobile sidebar */}
        <div className={cn('fixed inset-0 z-40 bg-scrim transition-opacity duration-300 lg:hidden', sidebarOpen ? 'opacity-100' : 'pointer-events-none opacity-0')} onClick={() => setSidebarOpen(false)} aria-hidden />
        <div className={cn('fixed inset-y-0 left-0 z-50 shadow-float transition-transform duration-[380ms] ease-apple lg:hidden', sidebarOpen ? 'translate-x-0' : '-translate-x-full shadow-none')} aria-hidden={!sidebarOpen}>
          <div className="h-full bg-surface-2">
            <Sidebar user={user} storage={storage} breakdown={breakdown} onLogout={logout} onNavigate={() => setSidebarOpen(false)} />
          </div>
        </div>

        <section className="relative min-w-0 flex-1 lg:h-dvh lg:overflow-y-auto" onScroll={(event) => setScrolled(event.currentTarget.scrollTop > 4)}>
          <header className={cn('sticky top-0 z-30 border-b transition-[border-color,background-color] duration-200', scrolled ? 'material border-separator' : 'border-transparent bg-canvas')}>
            {/* Phone/tablet */}
            <div className="flex flex-col gap-2.5 px-4 pb-3 pt-3 sm:px-6 lg:hidden">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-1">
                  <button type="button" className={cn(iconButton, '-ml-1.5')} aria-label="Open navigation" onClick={() => setSidebarOpen(true)}>
                    <Menu className="h-5 w-5" />
                  </button>
                  <BrandLogo className="h-7 w-7" />
                  <span className="ml-1.5 truncate text-[1.0625rem] font-semibold tracking-[-0.018em] text-label">ChiragDrive</span>
                </div>
                {toolbarButtons}
              </div>
              {searchField}
            </div>

            {/* Desktop */}
            <div className="mx-auto hidden h-14 max-w-[1440px] items-center gap-3 px-8 lg:flex">
              <div className="w-full max-w-md xl:max-w-lg">{searchField}</div>
              <div className="flex-1" />
              {headerActions ? <div className="flex shrink-0 items-center gap-2">{headerActions}</div> : null}
              {toolbarButtons}
            </div>
          </header>

          <div className="mx-auto w-full max-w-[1440px] px-4 pb-16 pt-4 sm:px-6 lg:px-8 lg:pt-6">
            <Outlet context={{ setHeaderActions } satisfies DriveLayoutContext} />
          </div>
        </section>
      </div>

      {uploadProgress.open ? (
        <div className="animate-rise material-thick fixed inset-x-3 bottom-3 z-[70] max-h-[70dvh] overflow-hidden rounded-2xl shadow-float sm:inset-x-auto sm:bottom-5 sm:right-5 sm:w-[380px]">
          <div className="flex items-center gap-3 px-4 py-3">
            <div className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-full', uploadDone ? 'bg-success-tint text-success' : uploadFailed ? 'bg-danger-tint text-danger' : 'bg-accent-tint text-accent')}>
              {uploadDone ? <CheckCircle2 className="h-5 w-5" /> : uploadFailed ? <AlertCircle className="h-5 w-5" /> : uploadProgress.percent >= 99 ? <Spinner className="h-[18px] w-[18px]" /> : <CloudUpload className="h-5 w-5" />}
            </div>
            <div className="min-w-0 flex-1">
              <p className="type-subhead truncate font-semibold text-label">
                {uploadDone ? 'Upload complete' : uploadProgress.status === 'partial' ? 'Some files didn’t upload' : uploadProgress.status === 'error' ? 'Upload failed' : uploadProgress.percent >= 99 ? 'Finishing up…' : 'Uploading'}
              </p>
              <p className="type-footnote truncate tabular-nums text-label-2">
                {uploadProgress.files.length > 1
                  ? `${filesDone} of ${uploadProgress.files.length} files${uploadDone ? '' : ` · ${uploadProgress.percent}%`}`
                  : `${uploadProgress.fileName}${uploadDone ? '' : ` · ${uploadProgress.percent}%`}`}
              </p>
            </div>
            <div className="flex items-center">
              <button type="button" className={cn(iconButton, 'h-8 w-8')} aria-label={uploadProgressCollapsed ? 'Expand upload details' : 'Collapse upload details'} onClick={() => setUploadProgressCollapsed(!uploadProgressCollapsed)}>
                <ChevronDown className={cn('h-4 w-4 transition-transform duration-300 ease-apple', uploadProgressCollapsed && 'rotate-180')} />
              </button>
              <button type="button" className={cn(iconButton, 'h-8 w-8')} aria-label="Close upload panel" onClick={() => setUploadProgress((current) => ({ ...current, open: false }))}>
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
          {!uploadDone ? <ProgressBar value={uploadProgress.percent} tone={uploadFailed ? 'danger' : 'accent'} className="h-[3px] rounded-none bg-transparent" label="Overall upload progress" /> : null}
          {!uploadProgressCollapsed && uploadProgress.files.length > 0 ? (
            <ul className="max-h-72 divide-y divide-separator overflow-y-auto border-t border-separator">
              {uploadProgress.files.map((file, index) => (
                <li key={`${file.name}-${file.size}-${index}`} className="px-4 py-2.5">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="type-subhead truncate text-label" title={file.name}>{file.name}</p>
                      <p className="type-caption tabular-nums text-label-2">
                        {formatBytes(file.size)}
                        {' · '}
                        <span className={file.status === 'error' ? 'text-danger' : file.status === 'done' ? 'text-success' : ''}>
                          {file.status === 'error' ? 'Failed' : file.status === 'done' ? 'Uploaded' : file.percent >= 99 ? 'Processing' : `${file.percent}%`}
                        </span>
                      </p>
                    </div>
                    {file.status === 'error' ? (
                      <Button variant="soft" size="sm" className="h-7 px-2.5" onClick={() => retryFailedUpload(file.name)}>Retry</Button>
                    ) : file.status === 'done' ? (
                      <CheckCircle2 className="h-[18px] w-[18px] shrink-0 text-success" />
                    ) : (
                      <svg viewBox="0 0 20 20" className="h-[18px] w-[18px] shrink-0 -rotate-90" aria-hidden>
                        <circle cx="10" cy="10" r="8" fill="none" stroke="var(--fill-strong)" strokeWidth="2.5" />
                        <circle cx="10" cy="10" r="8" fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" strokeDasharray={`${(file.percent / 100) * 50.27} 50.27`} className="transition-[stroke-dasharray] duration-500 ease-apple" />
                      </svg>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </main>
  )
}
