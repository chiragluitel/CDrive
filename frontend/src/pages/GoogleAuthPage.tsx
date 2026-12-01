import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Lock, XCircle } from 'lucide-react'
import { buttonVariants } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { apiFetch } from '@/lib/api'
import { setAuthSession, type AuthUser } from '@/lib/auth'
import { cn } from '@/lib/utils'
import { AuthShell } from '@/pages/LoginPage'

type AuthResponse = { accessToken: string; refreshToken: string; user: AuthUser }

export function GoogleAuthPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [message, setMessage] = useState('Completing Google sign-in...')
  const [state, setState] = useState<'working' | 'error' | 'disabled'>('working')
  const token = params.get('token')
  const status = params.get('status')
  const reason = params.get('reason')

  useEffect(() => {
    if (reason === 'registration_disabled') {
      setMessage('Registration is disabled on this server. Ask the administrator to create your account first.')
      setState('disabled')
      return
    }
    if (status === 'error' || !token) {
      setMessage('Google sign-in failed. Please try again.')
      setState('error')
      return
    }

    apiFetch<AuthResponse>('/auth/google/exchange', { method: 'POST', skipAuth: true, body: JSON.stringify({ token }) })
      .then((data) => {
        setAuthSession(data.accessToken, data.refreshToken, data.user)
        navigate('/all-files', { replace: true })
      })
      .catch((error) => {
        setMessage(error instanceof Error ? error.message : 'Google sign-in failed. Please try again.')
        setState('error')
      })
  }, [navigate, reason, status, token])

  if (state === 'working') {
    return (
      <AuthShell
        icon={<div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-surface text-label-2 shadow-card"><Spinner className="h-6 w-6" /></div>}
        title="Signing you in"
        subtitle="Finishing up with Google. This only takes a moment."
      >
        <span className="sr-only" role="status">{message}</span>
      </AuthShell>
    )
  }

  const disabled = state === 'disabled'
  return (
    <AuthShell
      icon={
        <div className={cn('flex h-14 w-14 items-center justify-center rounded-full', disabled ? 'bg-warning-tint text-warning' : 'bg-danger-tint text-danger')}>
          {disabled ? <Lock className="h-6 w-6" /> : <XCircle className="h-7 w-7" />}
        </div>
      }
      title={disabled ? 'Sign-ups are closed' : 'Couldn’t sign in with Google'}
      subtitle={message}
    >
      <div className="grid gap-2">
        <Link to="/login" className={cn(buttonVariants({ size: 'lg' }), 'w-full')}>Back to Sign In</Link>
      </div>
    </AuthShell>
  )
}
