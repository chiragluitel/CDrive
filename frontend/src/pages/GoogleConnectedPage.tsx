import { useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { CheckCircle2, XCircle } from 'lucide-react'
import { Spinner } from '@/components/ui/spinner'
import { cn } from '@/lib/utils'
import { AuthShell } from '@/pages/LoginPage'

export function GoogleConnectedPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const status = params.get('status') ?? 'success'
  const ok = status === 'success'

  useEffect(() => {
    window.opener?.postMessage({ type: 'GOOGLE_CONNECTED', status }, window.location.origin)
    const timer = window.setTimeout(() => {
      if (window.opener) window.close()
      else navigate('/settings')
    }, 800)
    return () => window.clearTimeout(timer)
  }, [navigate, status])

  return (
    <AuthShell
      icon={
        <div className={cn('animate-materialize flex h-14 w-14 items-center justify-center rounded-full', ok ? 'bg-success-tint text-success' : 'bg-danger-tint text-danger')}>
          {ok ? <CheckCircle2 className="h-7 w-7" /> : <XCircle className="h-7 w-7" />}
        </div>
      }
      title={ok ? 'Google Drive connected' : 'Connection failed'}
      subtitle={ok ? 'You can return to ChiragDrive. This window closes on its own.' : 'Close this window and try connecting again from Settings.'}
    >
      {ok ? (
        <p className="type-footnote flex items-center justify-center gap-2 text-label-3">
          <Spinner className="h-3.5 w-3.5" />Returning…
        </p>
      ) : null}
    </AuthShell>
  )
}
