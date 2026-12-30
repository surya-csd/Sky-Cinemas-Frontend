import { useState } from 'react'
import { Alert, Button, ButtonLink, Checkbox, Panel, SkeletonPayment, Ticket, TicketTear } from '@/components/ui'
import { cx } from '@/components/ui/cx'
import type { LivePayment, PayMethod } from '@/api/mvc/paymentPage'
import { paths } from '@/config/routes'
import { formatKWD } from '@/lib/currency'
import { Poster } from '@/features/movies/Poster'
import styles from './Booking.module.css'
import { BookingFrame } from './BookingFrame'
import { OutcomeCard } from './OutcomeCard'
import { TermsDialog } from './TermsDialog'
import { MethodMark } from './PaymentView'
import own from './PaymentView.module.css'
import { longSteps } from './steps'
import type { BookingContext } from './types'

export type LiveState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string; recoverTo: string }
  | { kind: 'ready'; payment: LivePayment }
  | { kind: 'cancelled' }
  | { kind: 'expired' }

interface Props {
  context: BookingContext
  state: LiveState
  /** Seconds the server says remain, counted down here for display only. The server enforces it. */
  secondsLeft: number
  busy: 'paying' | 'cancelling' | null
  /** An error from the last pay or cancel attempt. */
  notice: string | null
  back: string
  home: string
  onPay: (method: PayMethod) => void
  onCancel: () => void
}

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

export function LivePaymentView({ context, state, secondsLeft, busy, notice, back, home, onPay, onCancel }: Props) {
  const [method, setMethod] = useState<PayMethod>('knet')
  const [agreed, setAgreed] = useState(false)
  const [termsOpen, setTermsOpen] = useState(false)

  return (
    <BookingFrame title="Payment" back={{ to: back, label: 'Seats' }} steps={longSteps} current={2}>
      {state.kind === 'loading' && <SkeletonPayment methods={2} />}
      {state.kind === 'error' && (
        <Panel className={own.methods}>
          <Alert tone="danger">{state.message}</Alert>
          <ButtonLink to={state.recoverTo}>Choose seats again</ButtonLink>
        </Panel>
      )}
      {(state.kind === 'cancelled' || state.kind === 'expired') && (
        <OutcomeCard
          tone={state.kind}
          title={state.kind === 'cancelled' ? 'Booking Cancelled' : 'Session Expired'}
          message={state.kind === 'cancelled' ? 'Your booking was cancelled and the seats were released.' : 'Your session expired and the seats were released.'}
          primary={{ to: home, label: 'Back to showtimes' }}
          secondary={{ to: paths.home, label: 'Go to home' }}
        />
      )}
      {state.kind === 'ready' && (
        <div className={`${styles.columns} ${styles.centred}`}>
          <Panel className={own.methods}>
            <header className={own.head}>
              <div>
                <h1 className={own.title}>Payment Method</h1>
                <p className={own.sub}>
                  <strong>{clock(secondsLeft)}</strong> mins before session expires
                </p>
              </div>
            </header>
            {state.payment.walletOnly ? (
              <Alert tone="warning" title="Wallet payment is not available online yet">
                Please cancel this booking and choose another time, or contact SKY Cinemas.
              </Alert>
            ) : (
              <div role="radiogroup" aria-label="Payment method" className={own.options}>
                {state.payment.methods.knet && (
                  <label className={cx(own.option, method === 'knet' && own.active)}>
                    <input type="radio" name="method" checked={method === 'knet'} onChange={() => setMethod('knet')} />
                    <span className={own.radio} aria-hidden="true" />
                    <span className={own.optionText}>
                      <strong>KNET</strong>
                      <small>Redirect to secure KNET portal</small>
                    </span>
                    <MethodMark mark="knet" />
                  </label>
                )}
                {state.payment.methods.credit && (
                  <label className={cx(own.option, method === 'credit' && own.active)}>
                    <input type="radio" name="method" checked={method === 'credit'} onChange={() => setMethod('credit')} />
                    <span className={own.radio} aria-hidden="true" />
                    <span className={own.optionText}>
                      <strong>Credit Card</strong>
                      <small>Visa or Mastercard</small>
                    </span>
                    <MethodMark mark="cards" />
                  </label>
                )}
              </div>
            )}
            <p className={own.secure}>Secure checkout. Card details are never handled by this page.</p>
            {notice && <Alert tone="danger">{notice}</Alert>}
          </Panel>

          <Ticket tone="violet" className={own.summary} aria-label="Order summary">
            <header className={own.summaryHead}>
              <h2 className={own.summaryTitle}>SKY Cinemas • Order Summary</h2>
            </header>
            <div className={own.film}>
              <div className={own.poster}>
                <Poster src={context.posterUrl || state.payment.posterUrl} title={state.payment.movie || context.title} />
              </div>
              <div className={own.filmText}>
                <span className={own.kicker}>Film {state.payment.rating && `• ${state.payment.rating}`}</span>
                <strong className={own.filmTitle}>{state.payment.movie || context.title}</strong>
                <span>
                  {state.payment.date} • {state.payment.time}
                </span>
                {state.payment.category && <span>Category: {state.payment.category}</span>}
                <span>
                  Seats: {state.payment.seats} ({state.payment.quantity} {state.payment.quantity === '1' || state.payment.quantity === '01' ? 'Ticket' : 'Tickets'})
                </span>
              </div>
            </div>
            <TicketTear />
            <dl className={own.lines}>
              <div>
                <dt>Tickets:</dt>
                <dd>{formatKWD(state.payment.amount)}</dd>
              </div>
              {state.payment.food.map((item, index) => (
                <div key={`${item.name}-${index}`}>
                  <dt>
                    {item.name} × {item.quantity}
                  </dt>
                  <dd>{formatKWD(item.price)}</dd>
                </div>
              ))}
            </dl>
            <TicketTear />
            <p className={own.due}>
              <span>TOTAL PAYABLE</span>
              <strong>{formatKWD(state.payment.grandTotal)}</strong>
            </p>
            <Checkbox
              checked={agreed}
              onChange={(event) => setAgreed(event.target.checked)}
              label={
                <>
                  I agree to our <button type="button" className={styles.termsButton} onClick={() => setTermsOpen(true)}>
                    Terms and Conditions
                  </button>.
                </>
              }
            />
            <div className={own.action}>
              <Button
                disabled={!agreed || state.payment.walletOnly || busy !== null || (!state.payment.methods.knet && !state.payment.methods.credit)}
                loading={busy === 'paying'}
                onClick={() => onPay(method)}
              >
                {busy === 'paying' ? 'Redirecting…' : 'Make Payment'}
              </Button>
              <Button variant="ghost" disabled={busy !== null} loading={busy === 'cancelling'} onClick={onCancel}>
                Cancel booking
              </Button>
            </div>
          </Ticket>
        </div>
      )}
      <TermsDialog open={termsOpen} onClose={() => setTermsOpen(false)} />
    </BookingFrame>
  )
}
