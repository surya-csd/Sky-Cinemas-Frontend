import { useState } from 'react'
import { PasswordField } from '@/features/account/AuthLayout'
import { Alert, Button, ButtonLink, Panel, Tabs, TextField } from '@/components/ui'
import { validateGuest, validateLogin, hasErrors, mobileMaxLength } from '@/api/mvc/accountValidation'
import type { Credentials, ForgotResult, GuestDetails } from '@/api/mvc/account'
import styles from './Booking.module.css'
import own from './AccountView.module.css'
import { BookingFrame } from './BookingFrame'
import { accountSteps, screeningLine } from './steps'
import { seatName, type BookingContext } from './types'

export type AccountTab = 'guest' | 'login'

export interface AccountActions {
  guest: (input: GuestDetails) => void
  login: (input: Credentials) => void
  forgot: (email: string) => Promise<ForgotResult>
  continueSignedIn: () => void
}

interface Props {
  context: BookingContext
  seats: string[]
  back: string
  /** Why the step cannot be used (no held booking, expired session): the forms are not shown. */
  blocked?: { message: string; actionTo: string; actionLabel: string; changeTo?: string }
  signedIn: boolean
  busy: boolean
  /** The server's answer to the last attempt, shown as written. */
  error: string | null
  actions: AccountActions
}

const digits = (value: string) => value.replace(/\D/g, '').slice(0, mobileMaxLength)

export function AccountView({ context, seats, back, blocked, signedIn, busy, error, actions }: Props) {
  const [tab, setTab] = useState<AccountTab>('guest')
  const [tried, setTried] = useState<AccountTab | null>(null)
  const [guest, setGuest] = useState({ name: '', email: '', mobile: '' })
  const [login, setLogin] = useState({ email: '', password: '' })
  const [forgotNote, setForgotNote] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null)
  const [forgotBusy, setForgotBusy] = useState(false)

  const guestErrors = tried === 'guest' ? validateGuest(guest) : {}
  const loginErrors = tried === 'login' ? validateLogin(login) : {}

  return (
    <BookingFrame title="Sign in" back={{ to: back, label: 'Seats' }} steps={accountSteps} current={blocked ? 1 : 2} hasProgress={!blocked}>
      <div className={`${styles.columns} ${styles.centred}`}>
        <Panel className={own.forms}>
          <h1 className={own.title}>{blocked ? 'Your booking session has ended' : 'How would you like to continue?'}</h1>
          {blocked ? (
            <>
              <Alert tone="warning">{blocked.message}</Alert>
              <p className={styles.muted}>Nothing has been charged. Your showtime and ticket category are kept, so you can pick your seats again in a moment.</p>
              <div className={own.recover}>
                <ButtonLink to={blocked.actionTo}>{blocked.actionLabel}</ButtonLink>
                {blocked.changeTo && (
                  <ButtonLink variant="secondary" to={blocked.changeTo}>
                    Change showtime
                  </ButtonLink>
                )}
              </div>
            </>
          ) : signedIn ? (
            <>
              <Alert tone="success">{busy ? 'You are signed in. Taking you to payment…' : 'You are signed in to SKY Cinemas.'}</Alert>
              <Button onClick={actions.continueSignedIn} loading={busy}>
                Continue
              </Button>
            </>
          ) : (
            <>
              <Tabs
                label="Sign in options"
                value={tab}
                onChange={(value) => {
                  setTab(value)
                  setForgotNote(null)
                }}
                options={[
                  { value: 'guest', label: 'Guest login' },
                  { value: 'login', label: 'Registered user' },
                ]}
              >
                {tab === 'guest' && (
                  <form
                    noValidate
                    className={own.form}
                    onSubmit={(event) => {
                      event.preventDefault()
                      setTried('guest')
                      if (!hasErrors(validateGuest(guest)) && !busy) actions.guest(guest)
                    }}
                  >
                    <p className={styles.muted}>
                      The guest login creates a SKY Cinemas account for your e-mail and sends its password to it. If the e-mail already has an account, sign in instead.
                    </p>
                    <TextField label="Name" autoComplete="name" value={guest.name} error={guestErrors.name} onChange={(e) => setGuest({ ...guest, name: e.target.value })} />
                    <TextField label="Email ID" type="email" autoComplete="email" value={guest.email} error={guestErrors.email} onChange={(e) => setGuest({ ...guest, email: e.target.value })} />
                    <TextField
                      label="Mobile number"
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel-national"
                      value={guest.mobile}
                      error={guestErrors.mobile}
                      onChange={(e) => setGuest({ ...guest, mobile: digits(e.target.value) })}
                    />
                    <Button type="submit" loading={busy}>
                      Continue as guest
                    </Button>
                  </form>
                )}
                {tab === 'login' && (
                  <form
                    noValidate
                    className={own.form}
                    onSubmit={(event) => {
                      event.preventDefault()
                      setTried('login')
                      if (!hasErrors(validateLogin(login)) && !busy) {
                        setForgotNote(null)
                        actions.login(login)
                      }
                    }}
                  >
                    <TextField label="Email ID" type="email" autoComplete="email" value={login.email} error={loginErrors.email} onChange={(e) => setLogin({ ...login, email: e.target.value })} />
                    <PasswordField
                      label="Password"
                      autoComplete="current-password"
                      value={login.password}
                      error={loginErrors.password}
                      onChange={(e) => setLogin({ ...login, password: e.target.value })}
                    />
                    <button
                      type="button"
                      className={own.link}
                      disabled={forgotBusy}
                      onClick={() => {
                        setForgotBusy(true)
                        void actions.forgot(login.email).then((result) => {
                          setForgotNote({ tone: result.ok ? 'success' : 'danger', text: result.message })
                          setForgotBusy(false)
                        })
                      }}
                    >
                      Forgot Password?
                    </button>
                    {forgotNote && <Alert tone={forgotNote.tone}>{forgotNote.text}</Alert>}
                    <Button type="submit" loading={busy}>
                      Sign in
                    </Button>
                  </form>
                )}
              </Tabs>
              {error && !forgotNote && <Alert tone="danger">{error}</Alert>}
              <p className={styles.muted}>Your e-mail, mobile number and password are sent only to the SKY Cinemas booking server. This page does not keep them.</p>
            </>
          )}
        </Panel>

        <Panel className={own.summary} aria-label="Your booking">
          <h2 className={own.summaryTitle}>Your booking</h2>
          <dl className={own.lines}>
            <div>
              <dt>Film</dt>
              <dd>{context.title}</dd>
            </div>
            <div>
              <dt>Showtime</dt>
              <dd>{screeningLine(context)}</dd>
            </div>
            <div>
              <dt>Seats</dt>
              <dd>{seats.map(seatName).join(', ') || '—'}</dd>
            </div>
          </dl>
          <p className={styles.muted}>
            {blocked
              ? 'These seats are no longer held for you. Choose them again to continue; they may have been taken in the meantime.'
              : 'Your seats are held while you sign in. The amount to pay is confirmed by the booking server on the next page.'}
          </p>
        </Panel>
      </div>
    </BookingFrame>
  )
}
