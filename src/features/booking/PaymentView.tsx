import { useState } from 'react'
import { Alert, Badge, Button, ButtonLink, Checkbox, Chips, Panel, Ticket, TicketTear } from '@/components/ui'
import { cx } from '@/components/ui/cx'
import { Poster } from '@/features/movies/Poster'
import styles from './Booking.module.css'
import { BookingFrame } from './BookingFrame'
import { TermsDialog } from './TermsDialog'
import { longSteps, screeningLine } from './steps'
import own from './PaymentView.module.css'
import { money, seatName, type BookingContext } from './types'

type Mark = 'knet' | 'cards' | 'movie'

const methods: { id: string; name: string; note: string; mark: Mark }[] = [
  { id: 'knet', name: 'KNET (Kuwait Debit)', note: 'Redirect to secure KNET portal', mark: 'knet' },
  { id: 'card', name: 'Credit / Debit Card', note: 'Visa or Mastercard', mark: 'cards' },
  { id: 'moviecard', name: 'SKY Movie Card', note: 'Tickets only (not concessions) • Earn 10 pts/KWD (500 pts = Free Ticket) • Online registration required', mark: 'movie' },
]

/** Plain decorative marks. They are not the payment brands' logos. */
export function MethodMark({ mark }: { mark: Mark }) {
  if (mark === 'knet') return <span className={own.mark}>KNET</span>
  if (mark === 'cards') {
    return (
      <span className={own.marks}>
        <span className={own.mark}>VISA</span>
        <span className={cx(own.mark, own.circles)}>
          <i />
          <i />
        </span>
      </span>
    )
  }
  return (
    <span className={own.mark}>
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4z" />
      </svg>
    </span>
  )
}

type PaymentStatus = 'default' | 'error' | 'processing'

interface Props {
  context: BookingContext
  seats: string[]
  amount: number | null
  back: string
  /** Set only by the design preview. Real payments are not connected. */
  next?: string
  status?: PaymentStatus
  /** Design preview only: lets each state be shown. */
  onStatus?: (status: PaymentStatus) => void
}

export function PaymentView({ context, seats, amount, back, next, status = 'default', onStatus }: Props) {
  const [method, setMethod] = useState('knet')
  const [agreed, setAgreed] = useState(false)
  const [termsOpen, setTermsOpen] = useState(false)

  return (
    <BookingFrame title="Payment" back={{ to: back, label: 'Seats' }} steps={longSteps} current={2}>
      <div className={`${styles.columns} ${styles.centred}`}>
        <Panel className={own.methods}>
          <header className={own.head}>
            <div>
              <h1 className={own.title}>Payment Method</h1>
              <p className={own.sub}>Choose how you would like to pay.</p>
            </div>
            <span className={own.tap} aria-hidden="true">
              <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M6 9a4.2 4.2 0 0 1 0 6M10 7a7 7 0 0 1 0 10M14 5a9.8 9.8 0 0 1 0 14" />
              </svg>
            </span>
          </header>
          {onStatus && (
            <Chips
              label="Payment state"
              value={status}
              options={[
                { value: 'default', label: 'Default' },
                { value: 'error', label: 'Error' },
                { value: 'processing', label: 'Processing' },
              ]}
              onChange={onStatus}
            />
          )}
          <div role="radiogroup" aria-label="Payment method" className={own.options}>
            {methods.map((item) => (
              <label key={item.id} className={cx(own.option, method === item.id && own.active)}>
                <input type="radio" name="method" checked={method === item.id} onChange={() => setMethod(item.id)} />
                <span className={own.radio} aria-hidden="true" />
                <span className={own.optionText}>
                  <strong>{item.name}</strong>
                  <small>{item.note}</small>
                </span>
                <MethodMark mark={item.mark} />
              </label>
            ))}
          </div>
          <p className={own.secure}>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <rect x="5" y="11" width="14" height="9" rx="2" />
              <path d="M8 11V8a4 4 0 0 1 8 0v3" />
            </svg>
            Secure checkout. Card details are never handled by this page.
          </p>
          {status === 'error' && <Alert tone="danger">The payment was declined. No amount was taken.</Alert>}
          <Alert tone="warning" title="Online payment is not available">
            No real payment is processed and no ticket is issued.
          </Alert>
        </Panel>

        <Ticket tone="violet" className={own.summary} aria-label="Order summary">
          <header className={own.summaryHead}>
            <h2 className={own.summaryTitle}>SKY Cinemas • Order Summary</h2>
            {next && <Badge tone="warning">Prototype only</Badge>}
          </header>
          <div className={own.film}>
            <div className={own.poster}>
              <Poster src={context.posterUrl} title={context.title} />
            </div>
            <div className={own.filmText}>
              <span className={own.kicker}>Film</span>
              <strong className={own.filmTitle}>{context.title}</strong>
              <span>{screeningLine(context)}</span>
              <span>
                Seats: {seats.map(seatName).join(', ') || 'none selected'} ({seats.length} {seats.length === 1 ? 'Ticket' : 'Tickets'})
              </span>
            </div>
          </div>
          <TicketTear />
          <dl className={own.lines}>
            <div>
              <dt>Itemized Cost:</dt>
              <dd>{amount === null ? 'Confirmed by the server' : money(amount)}</dd>
            </div>
            <div>
              <dt>Booking Fee:</dt>
              <dd>Added by the server</dd>
            </div>
          </dl>
          <TicketTear />
          <p className={own.due}>
            <span>TOTAL PAYABLE</span>
            <strong>{amount === null ? '—' : money(amount)}</strong>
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
            {next && status === 'default' && agreed ? (
              <ButtonLink to={next}>Complete Booking</ButtonLink>
            ) : (
              <Button disabled loading={status === 'processing'}>
                {status === 'processing' ? 'Processing…' : 'Complete Booking'}
              </Button>
            )}
          </div>
        </Ticket>
      </div>
      <TermsDialog open={termsOpen} onClose={() => setTermsOpen(false)} />
    </BookingFrame>
  )
}
