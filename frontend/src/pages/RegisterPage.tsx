import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Lock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Banner } from '@/components/ui/feedback'
import { GoogleLogo } from '@/components/auth/GoogleLogo'
import { Field, Input } from '@/components/ui/input'
import { apiFetch } from '@/lib/api'
import { setAuthSession, type AuthUser } from '@/lib/auth'
import { cn } from '@/lib/utils'
import { AuthShell, OrDivider, PasswordInput } from '@/pages/LoginPage'

type AuthResponse = { accessToken: string; refreshToken: string; user: AuthUser }
const recaptchaSiteKey = import.meta.env.VITE_RECAPTCHA_SITE_KEY?.trim()
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

declare global {
  interface Window {
    grecaptcha?: {
      render: (element: HTMLElement, options: { sitekey: string; callback: (token: string) => void; 'expired-callback': () => void }) => number
      reset: (widgetId?: number) => void
    }
  }
}

export function RegisterPage() {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [captchaToken, setCaptchaToken] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  const [registrationOpen, setRegistrationOpen] = useState(true)
  const [touched, setTouched] = useState({ name: false, email: false, password: false })
  const recaptchaRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    apiFetch<{ open: boolean }>('/auth/registration', { skipAuth: true })
      .then((data) => setRegistrationOpen(data.open))
      .catch(() => undefined)
  }, [])
  const recaptchaWidgetId = useRef<number | null>(null)

  useEffect(() => {
    if (!recaptchaSiteKey) return
    const scriptId = 'google-recaptcha-script'
    const renderCaptcha = () => {
      if (!recaptchaRef.current || !window.grecaptcha || recaptchaWidgetId.current !== null) return
      recaptchaWidgetId.current = window.grecaptcha.render(recaptchaRef.current, {
        sitekey: recaptchaSiteKey,
        callback: setCaptchaToken,
        'expired-callback': () => setCaptchaToken(''),
      })
    }

    if (!document.getElementById(scriptId)) {
      const script = document.createElement('script')
      script.id = scriptId
      script.src = 'https://www.google.com/recaptcha/api.js?render=explicit'
      script.async = true
      script.defer = true
      script.onload = renderCaptcha
      document.body.appendChild(script)
    } else {
      renderCaptcha()
    }
  }, [])

  async function continueWithGoogle() {
    setGoogleLoading(true)
    setError('')
    try {
      const data = await apiFetch<{ url: string }>('/auth/google/url', { skipAuth: true })
      window.location.href = data.url
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google register failed')
      setGoogleLoading(false)
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    setLoading(true)
    setError('')
    if (recaptchaSiteKey && !captchaToken) {
      setError('Please complete the captcha.')
      setLoading(false)
      return
    }
    try {
      const data = await apiFetch<AuthResponse>('/auth/register', { method: 'POST', skipAuth: true, body: JSON.stringify({ name, email, password, captchaToken }) })
      setAuthSession(data.accessToken, data.refreshToken, data.user)
      navigate('/all-files')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Register failed')
      if (recaptchaWidgetId.current !== null) window.grecaptcha?.reset(recaptchaWidgetId.current)
      setCaptchaToken('')
    } finally {
      setLoading(false)
    }
  }

  const nameInvalid = touched.name && name.length > 0 && name.trim().length < 2
  const emailInvalid = touched.email && email.length > 0 && !emailPattern.test(email)
  const passwordShort = password.length > 0 && password.length < 8

  return (
    <AuthShell
      title="Create your ChiragDrive account"
      subtitle="One place for every Drive and bucket you own."
      footer={<>Already have an account? <Link className="font-medium text-accent hover:underline" to="/login">Sign in</Link></>}
    >
      {!registrationOpen ? (
        <div className="animate-rise mb-6 flex flex-col items-center rounded-2xl bg-surface px-6 py-6 text-center shadow-card">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-warning-tint text-warning">
            <Lock className="h-5 w-5" />
          </div>
          <p className="type-headline mt-3 text-label">Sign-ups are closed</p>
          <p className="type-subhead mt-1 text-label-2">Registration is disabled on this server. Ask the administrator to create your account.</p>
        </div>
      ) : null}

      <div className={cn('grid gap-5 transition-opacity duration-300', !registrationOpen && 'pointer-events-none opacity-50')} aria-disabled={!registrationOpen || undefined}>
        <div className="grid gap-1.5">
          <Button variant="secondary" size="lg" className="w-full bg-surface shadow-card hover:bg-surface-2" loading={googleLoading} disabled={!registrationOpen} onClick={continueWithGoogle}>
            {googleLoading ? null : <GoogleLogo className="h-[18px] w-[18px]" />}
            {googleLoading ? 'Redirecting to Google…' : 'Continue with Google'}
          </Button>
          <p className="type-footnote text-center text-label-3">Signs you in and connects that Google Drive.</p>
        </div>

        <OrDivider />

        <form onSubmit={submit} className="grid gap-4">
          <Field label="Name" htmlFor="register-name" error={nameInvalid ? 'Use at least 2 characters.' : undefined}>
            <Input
              id="register-name"
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onBlur={() => setTouched((t) => ({ ...t, name: true }))}
              aria-invalid={nameInvalid || undefined}
              className={cn('h-11', nameInvalid && 'border-danger focus:border-danger')}
              required
            />
          </Field>
          <Field label="Email" htmlFor="register-email" error={emailInvalid ? 'Enter a valid email address.' : undefined}>
            <Input
              id="register-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onBlur={() => setTouched((t) => ({ ...t, email: true }))}
              aria-invalid={emailInvalid || undefined}
              className={cn('h-11', emailInvalid && 'border-danger focus:border-danger')}
              required
            />
          </Field>
          <Field
            label="Password"
            htmlFor="register-password"
            error={touched.password && passwordShort ? 'Use at least 8 characters.' : undefined}
            hint={!(touched.password && passwordShort) ? (
              <span className={cn('transition-colors', password.length >= 8 && 'text-success')}>
                {password.length >= 8 ? 'Looks good.' : 'At least 8 characters.'}
              </span>
            ) : undefined}
          >
            <PasswordInput
              id="register-password"
              value={password}
              onChange={setPassword}
              minLength={8}
              autoComplete="new-password"
              invalid={touched.password && passwordShort}
              onBlur={() => setTouched((t) => ({ ...t, password: true }))}
            />
          </Field>
          {recaptchaSiteKey ? <div className="flex min-h-[78px] justify-center overflow-hidden rounded-xl bg-fill-2 p-2"><div ref={recaptchaRef} /></div> : null}
          {error ? <Banner tone="danger">{error}</Banner> : null}
          <Button size="lg" className="mt-1 w-full" loading={loading} disabled={!registrationOpen}>{loading ? 'Creating account…' : 'Create Account'}</Button>
        </form>
      </div>
    </AuthShell>
  )
}
