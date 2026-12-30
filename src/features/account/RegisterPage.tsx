import { Lock, Mail, Phone, User } from 'lucide-react'
import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router'
import { siteRegister } from '@/api/mvc/account'
import { hasErrors, mobileMaxLength, registerPasswordMax, passwordRule, validateRegister } from '@/api/mvc/accountValidation'
import { Alert, Button, Checkbox, TextField, useToast } from '@/components/ui'
import { paths } from '@/config/routes'
import { AuthLayout, PasswordField } from './AuthLayout'
import styles from './Auth.module.css'

export default function RegisterPage() {
  const navigate = useNavigate()
  const notify = useToast()
  const queryClient = useQueryClient()
  const [form, setForm] = useState({ name: '', email: '', mobile: '', password: '', confirm: '', terms: false })
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const errors = tried ? validateRegister(form) : {}

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setTried(true)
    setError('')
    if (busy || hasErrors(validateRegister(form))) return
    setBusy(true)
    const result = await siteRegister(form)
    setBusy(false)
    if (result.ok) {
      await queryClient.invalidateQueries({ queryKey: ['session'] })
      notify('Your account is ready and you are signed in.', 'success')
      void navigate(paths.home)
    } else setError(result.message)
  }

  return (
    <AuthLayout
      title="Create Account"
      eyebrow="Member Benefits"
      heading="Join SKY CINEMAS"
      points={['Activate your SKY Movie Card', 'Priority VIP & Laser seating', 'Fast checkout & e-ticket wallet']}
    >
      <h1>Create Account</h1>
      <p className={styles.muted}>Register to book tickets online and activate your SKY Movie Card.</p>
      <form noValidate onSubmit={(event) => void submit(event)}>
        {error && <Alert tone="danger">{error}</Alert>}
        <TextField label="Full Name" icon={<User size={15} />} autoComplete="name" value={form.name} error={errors.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <TextField label="Email Address" icon={<Mail size={15} />} type="email" autoComplete="email" value={form.email} error={errors.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <TextField
          label="Phone Number"
          icon={<Phone size={15} />}
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          value={form.mobile}
          error={errors.mobile}
          onChange={(e) => setForm({ ...form, mobile: e.target.value.replace(/\D/g, '').slice(0, mobileMaxLength) })}
        />
        <PasswordField
          label="Password"
          icon={<Lock size={15} />}
          autoComplete="new-password"
          hint={passwordRule}
          maxLength={registerPasswordMax}
          value={form.password}
          error={errors.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
        />
        <PasswordField label="Confirm Password" maxLength={registerPasswordMax} icon={<Lock size={15} />} autoComplete="new-password" value={form.confirm} error={errors.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} />
        <Checkbox
          checked={form.terms}
          onChange={(e) => setForm({ ...form, terms: e.target.checked })}
          label={
            <>
              I agree to the <Link to={paths.terms}>Terms and Conditions</Link>
            </>
          }
        />
        {errors.terms && <Alert tone="danger">{errors.terms}</Alert>}
        <Button type="submit" loading={busy}>
          Create Account
        </Button>
      </form>
      <p className={styles.alt}>
        Already registered? <Link to={paths.login}>Sign In</Link>
      </p>
    </AuthLayout>
  )
}
