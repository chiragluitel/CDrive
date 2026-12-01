import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Eye, EyeOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { BrandLogo } from '@/components/drive/BrandLogo'
import { Banner } from '@/components/ui/feedback'
import { GoogleLogo } from '@/components/auth/GoogleLogo'
import { Field, Input } from '@/components/ui/input'
import { apiFetch } from '@/lib/api'
import { setAuthSession, type AuthUser } from '@/lib/auth'
import { cn } from '@/lib/utils'

type AuthResponse = { accessToken: string; refreshToken: string; user: AuthUser }

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Shared centered frame for sign-in, sign-up and auth hand-off screens. */
export function AuthShell({ title, subtitle, children, footer, icon }: { title: ReactNode; subtitle?: ReactNode; children: ReactNode; footer?: ReactNode; icon?: ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col bg-canvas">
      <div className="flex flex-1 items-center justify-center px-5 py-12">
        <div className="animate-rise w-full max-w-[380px]">
          <div className="flex flex-col items-center text-center">
            {icon ?? <BrandLogo className="h-14 w-14" />}
            <h1 className="type-title-1 mt-5 text-label">{title}</h1>
            {subtitle ? <p className="type-body mt-2 text-label-2">{subtitle}</p> : null}
          </div>
          <div className="mt-8">{children}</div>
          {footer ? <div className="type-callout mt-8 text-center text-label-2">{footer}</div> : null}
        </div>
      </div>
      <p className="type-caption pb-6 text-center text-label-3">ChiragDrive · All your cloud storage in one drive</p>
    </main>
  )
}

export function OrDivider() {
  return (
    <div className="type-footnote flex items-center gap-3 text-label-3" role="separator">
      <span className="h-px flex-1 bg-separator" />
      or
      <span className="h-px flex-1 bg-separator" />
    </div>
  )
}

export function PasswordInput({ id, value, onChange, minLength, autoComplete, invalid, onBlur }: { id: string; value: string; onChange: (value: string) => void; minLength?: number; autoComplete: string; invalid?: boolean; onBlur?: () => void }) {
  const [visible, setVisible] = useState(false)
  return (
    <div className="relative">
      <Input
        id={id}
        type={visible ? 'text' : 'password'}
        value={value}
        minLength={minLength}
        autoComplete={autoComplete}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        aria-invalid={invalid || undefined}
        className={cn('h-11 pr-11', invalid && 'border-danger focus:border-danger')}
        required
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        className="pressable absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-label-3 hover:bg-fill-2 hover:text-label"
      >
        {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  )
}

export function LoginPage() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  const [emailTouched, setEmailTouched] = useState(false)

  const emailInvalid = emailTouched && email.length > 0 && !emailPattern.test(email)

  async function continueWithGoogle() {
    setGoogleLoading(true)
    setError('')
    try {
      const data = await apiFetch<{ url: string }>('/auth/google/url', { skipAuth: true })
      window.location.href = data.url
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google login failed')
      setGoogleLoading(false)
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    setLoading(true)
    setError('')
    try {
      const data = await apiFetch<AuthResponse>('/auth/login', { method: 'POST', skipAuth: true, body: JSON.stringify({ email, password }) })
      setAuthSession(data.accessToken, data.refreshToken, data.user)
      navigate('/all-files')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed')
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell
      title="Sign in to ChiragDrive"
      subtitle="Your files, across every connected account."
      footer={<>New to ChiragDrive? <Link className="font-medium text-accent hover:underline" to="/register">Create an account</Link></>}
    >
      <div className="grid gap-5">
        <Button variant="secondary" size="lg" className="w-full bg-surface shadow-card hover:bg-surface-2" loading={googleLoading} onClick={continueWithGoogle}>
          {googleLoading ? null : <GoogleLogo className="h-[18px] w-[18px]" />}
          {googleLoading ? 'Redirecting to Google…' : 'Continue with Google'}
        </Button>

        <OrDivider />

        <form onSubmit={submit} className="grid gap-4">
          <Field label="Email" htmlFor="login-email" error={emailInvalid ? 'Enter a valid email address.' : undefined}>
            <Input
              id="login-email"
              type="email"
              autoComplete="email"
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onBlur={() => setEmailTouched(true)}
              aria-invalid={emailInvalid || undefined}
              className={cn('h-11', emailInvalid && 'border-danger focus:border-danger')}
              required
            />
          </Field>
          <Field label="Password" htmlFor="login-password">
            <PasswordInput id="login-password" value={password} onChange={setPassword} autoComplete="current-password" />
          </Field>
          {error ? <Banner tone="danger">{error}</Banner> : null}
          <Button size="lg" className="mt-1 w-full" loading={loading}>{loading ? 'Signing in…' : 'Sign In'}</Button>
        </form>
      </div>
    </AuthShell>
  )
}
