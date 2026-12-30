import { venue } from '@/content/site'
import { Lock, Mail } from 'lucide-react'
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { siteLogin } from '@/api/mvc/account'
import { hasErrors, validateLogin } from '@/api/mvc/accountValidation'
import { Alert, Button, TextField, useToast } from '@/components/ui'
import { paths } from '@/config/routes'
import { useAuth } from '@/features/auth/useAuth'
import { AuthLayout, PasswordField } from './AuthLayout'
import styles from './Auth.module.css'

export default function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { isAuthenticated } = useAuth()
  // Where the visitor was heading when the site asked them to sign in. Only in-site paths are followed.
  const from = (location.state as { from?: unknown } | null)?.from
  const destination = typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') ? from : paths.home
  const notify = useToast()
  const queryClient = useQueryClient()
  const [form, setForm] = useState({ email: '', password: '' })
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const errors = tried ? validateLogin(form) : {}

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setTried(true)
    setError('')
    if (busy || hasErrors(validateLogin(form))) return
    setBusy(true)
    const result = await siteLogin(form)
    if (result.ok) {
      // busy stays on until we have left, so the already-signed-in redirect below cannot race this one.
      await queryClient.invalidateQueries({ queryKey: ['session'] })
      notify('You are signed in.', 'success')
      void navigate(destination, { replace: true })
    } else {
      setBusy(false)
      setError(result.message)
    }
  }

  // Already signed in: there is nothing to do here, so go on instead of showing the form again.
  if (isAuthenticated && !busy) return <Navigate to={destination === paths.home ? paths.account : destination} replace />

  return (
    <AuthLayout
      title="Login"
      eyebrow={venue.eyebrow}
      heading="Your Cinema Member Hub"
      points={['Instant seat & showtime booking', 'SKY Movie Card balance & rewards', 'Skip-the-queue snack pre-orders']}
    >
      <h1>Welcome Back</h1>
      <p className={styles.muted}>Sign in to manage bookings and your SKY Movie Card.</p>
      <form noValidate onSubmit={(event) => void submit(event)}>
        {error && <Alert tone="danger">{error}</Alert>}
        <TextField label="Email Address" icon={<Mail size={15} />} type="email" autoComplete="email" value={form.email} error={errors.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <PasswordField label="Password" icon={<Lock size={15} />} autoComplete="current-password" value={form.password} error={errors.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
        <p>
          <Link to={paths.forgotPassword} state={{ email: form.email.trim() }}>Forgot Password?</Link>
        </p>
        <Button type="submit" loading={busy}>
          Sign In
        </Button>
      </form>
      <p className={styles.alt}>
        New to SKY CINEMAS? <Link to={paths.register}>Create an Account</Link>
      </p>
    </AuthLayout>
  )
}
