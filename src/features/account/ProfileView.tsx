import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { updateProfile, type AccountProfile } from '@/api/mvc/myAccount'
import { mobileMaxLength } from '@/api/mvc/accountValidation'
import { Alert, Button, ButtonLink, Panel, TextField } from '@/components/ui'
import { paths } from '@/config/routes'
import { AccountShell } from './AccountShell'
import styles from './Account.module.css'
import { initials } from './initials'

export function ProfileView({ name, profile }: { name: string; profile: AccountProfile }) {
  const queryClient = useQueryClient()
  const [form, setForm] = useState(profile)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null)
  const set = (key: keyof AccountProfile) => (event: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [key]: event.target.value })

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setNote(null)
    void updateProfile(form).then(async (result) => {
      setNote({ tone: result.ok ? 'success' : 'danger', text: result.message })
      if (result.ok) await queryClient.invalidateQueries({ queryKey: ['my-account'] })
      setBusy(false)
    })
  }

  return (
    <AccountShell title="Edit Profile" name={name}>
      <Panel tone="cool" edge="cyan" className={styles.row}>
        <span className={styles.avatar}>{initials(name)}</span>
        <div className={styles.grow}>
          <h1>{name}</h1>
          <p className={styles.muted}>{profile.email}</p>
        </div>
        <ButtonLink variant="secondary" to={paths.password}>
          Change Password
        </ButtonLink>
      </Panel>
      <Panel edge="gold">
        <h2>Personal Information</h2>
        <form noValidate onSubmit={submit} className={styles.form}>
          <TextField label="First Name" autoComplete="given-name" value={form.firstName} onChange={set('firstName')} />
          <TextField label="Last Name" autoComplete="family-name" value={form.lastName} onChange={set('lastName')} />
          <TextField label="Email Address" type="email" value={form.email} readOnly hint="Your e-mail cannot be changed." />
          <TextField
            label="Mobile Number"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            value={form.mobile}
            onChange={(event) => setForm({ ...form, mobile: event.target.value.replace(/\D/g, '').slice(0, mobileMaxLength) })}
          />
          <TextField label="Address 1" autoComplete="address-line1" value={form.address1} onChange={set('address1')} />
          <TextField label="Address 2" autoComplete="address-line2" value={form.address2} onChange={set('address2')} />
          {note && (
            <div className={styles.full}>
              <Alert tone={note.tone}>{note.text}</Alert>
            </div>
          )}
          <div className={`${styles.actions} ${styles.full} ${styles.end}`}>
            <ButtonLink variant="secondary" to={paths.home}>
              Cancel
            </ButtonLink>
            <Button type="submit" loading={busy}>
              Save Changes
            </Button>
          </div>
        </form>
      </Panel>
    </AccountShell>
  )
}
