import { useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { changePassword, siteForgotPassword } from '@/api/mvc/account'
import { hasErrors, passwordRule, registerPasswordMax, validateChangePassword } from '@/api/mvc/accountValidation'
import { Alert, Button, ButtonLink, Panel, TextField } from '@/components/ui'
import { paths } from '@/config/routes'
import { PasswordField } from './AuthLayout'
import styles from './Account.module.css'

type Note = { tone: 'success' | 'danger'; text: string } | null

/**
 * Forgot password (public: sign-in page link, e-mails the password) or change password (signed-in account only).
 * Both go through the existing site's own pages. Forgot is never offered inside the account, like the old site.
 */
export function PasswordPanel({ initial }: { initial: 'forgot' | 'change' }) {
  const tab = initial
  // The sign-in page passes along the e-mail the visitor had already typed.
  const typedEmail = (useLocation().state as { email?: unknown } | null)?.email
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [email, setEmail] = useState(typeof typedEmail === 'string' ? typedEmail : '')
  const [form, setForm] = useState({ current: '', password: '', confirm: '' })
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<Note>(null)
  const errors = tried && tab === 'change' ? validateChangePassword(form) : {}

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy) return
    setNote(null)
    if (tab === 'forgot') {
      setBusy(true)
      void siteForgotPassword(email).then((result) => {
        setNote({ tone: result.ok ? 'success' : 'danger', text: result.message })
        setBusy(false)
      })
      return
    }
    setTried(true)
    if (hasErrors(validateChangePassword(form))) return
    setBusy(true)
    void changePassword(form).then((result) => {
      setBusy(false)
      if (result.ok) {
        setNote({ tone: 'success', text: result.message })
        setForm({ current: '', password: '', confirm: '' })
        setTried(false)
        return
      }
      setNote({ tone: 'danger', text: result.message })
      if (result.kind === 'signed_out') {
        void queryClient.invalidateQueries({ queryKey: ['session'] })
        void navigate(paths.login)
      }
    })
  }

  return (
    <>
      <header>
        <h1>{tab === 'forgot' ? 'Forgot Password' : 'Change Password'}</h1>
        <p className={styles.muted}>
          {tab === 'forgot' ? 'We will e-mail your password to the address you registered with.' : 'Update the password of your signed-in account.'}
        </p>
      </header>
      <Panel edge="gold" className={styles.recovery}>
        <form noValidate onSubmit={onSubmit} className={styles.narrow}>
          {tab === 'forgot' ? (
            <>
              <p className={styles.muted}>Enter your registered e-mail and we will send your password to it.</p>
              <TextField label="Registered Email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
            </>
          ) : (
            <>
              <PasswordField label="Current Password" autoComplete="current-password" value={form.current} error={errors.current} onChange={(e) => setForm({ ...form, current: e.target.value })} />
              <div className={styles.pair}>
                <PasswordField
                  label="New Password"
                  autoComplete="new-password"
                  hint={passwordRule}
                  maxLength={registerPasswordMax}
                  value={form.password}
                  error={errors.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                />
                <PasswordField label="Confirm New Password" maxLength={registerPasswordMax} autoComplete="new-password" value={form.confirm} error={errors.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} />
              </div>
            </>
          )}
          {note && <Alert tone={note.tone}>{note.text}</Alert>}
          <div className={styles.actions}>
            <Button type="submit" loading={busy}>
              {tab === 'forgot' ? 'Email My Password' : 'Change Password'}
            </Button>
            {tab === 'forgot' ? (
              <ButtonLink variant="secondary" to={paths.login}>
                Back to Sign In
              </ButtonLink>
            ) : (
              <ButtonLink variant="secondary" to={paths.account}>
                Back to Edit Profile
              </ButtonLink>
            )}
          </div>
        </form>
      </Panel>
    </>
  )
}
