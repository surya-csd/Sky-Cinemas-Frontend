import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Alert, Button, ButtonLink, TextField, Panel, Spinner, Ticket, TicketTear } from '@/components/ui'
import { venue } from '@/content/site'
import { Poster } from '@/features/movies/Poster'
import styles from './Booking.module.css'
import ticket from './SummaryView.module.css'
import { BookingFrame } from './BookingFrame'
import { screeningLine, shortSteps } from './steps'
import type { PricedLine } from './pricing'
import { money, seatName, type BookingContext } from './types'

export interface Price {
  seats: number
  /** Null while the booking fee is not known. */
  fee: number | null
}

interface Props {
  context: BookingContext
  seats: string[]
  /** Null until the server can price the order. */
  price: Price | null
  /** Seat price lines from the server's ticket prices. */
  lines?: PricedLine[]
  /** Where the prices stand: not requested, loading, failed or ready. */
  pricing?: 'off' | 'loading' | 'error' | 'ready'
  /** Chosen seats that the live seat plan no longer shows as free. */
  unavailableSeats?: string[]
  /** Present only when the MVC handoff is enabled. Continue then sends the seats to the booking server instead of going to React payment. */
  handoff?: {
    ready: boolean
    busy?: boolean
    error: string | null
    onContinue: () => void
    /** Seats were already handed to the booking server: no second hold is offered. */
    held?: { continueTo: string; onStartOver: () => void }
  }
  category?: 'family' | 'general'
  back: string
  next: string
}

const validEmail = (value: string) => /^\S+@\S+\.\S+$/.test(value)
const validMobile = (value: string) => /^\d{8}$/.test(value.replace(/\s/g, ''))

export function SummaryView({ context, seats, price, lines = [], pricing = 'off', unavailableSeats = [], handoff, category, back, next }: Props) {
  const navigate = useNavigate()
  const [tried, setTried] = useState(false)
  const [email, setEmail] = useState('')
  const [mobile, setMobile] = useState('')
  const total = price && price.fee !== null ? money(price.seats + price.fee) : null

  return (
    <BookingFrame title="Booking Summary" back={{ to: back, label: 'Back to Seats' }} steps={shortSteps} current={1} hasProgress={seats.length > 0}>
      <form
        noValidate
        className={`${styles.columns} ${styles.centred} ${ticket.layout}`}
        onSubmit={(event) => {
          event.preventDefault()
          setTried(true)
          if (handoff) {
            if (handoff.ready) handoff.onContinue()
            return
          }
          if (unavailableSeats.length === 0 && validEmail(email) && validMobile(mobile)) void navigate(next)
        }}
      >
        <Panel className={ticket.pass} aria-label="Your booking">
          <h1 className={ticket.panelTitle}>Your Booking</h1>
          <div className={ticket.film}>
            <div className={ticket.poster}>
              <Poster src={context.posterUrl} title={context.title} />
            </div>
            <div className={ticket.filmText}>
              <p className={ticket.kicker}>{context.isVip ? 'VIP Luxury Lounge' : context.experience}</p>
              <strong className={ticket.filmTitle}>{context.title}</strong>
              <p className={styles.muted}>{[context.rating, context.meta].filter(Boolean).join(' • ')}</p>
            </div>
          </div>
          <dl className={ticket.details}>
            <div>
              <dt>Cinema</dt>
              <dd>{venue.title}</dd>
            </div>
            <div>
              <dt>Showtime</dt>
              <dd>{screeningLine(context)}</dd>
            </div>
            <div>
              <dt>Ticket category</dt>
              <dd>{context.isVip ? 'VIP Luxury Lounge' : category === 'family' ? 'Family' : 'General'}</dd>
            </div>
            <div>
              <dt>Tickets</dt>
              <dd>{seats.length}</dd>
            </div>
          </dl>
          <div>
            <h2 className={ticket.label}>Your seats</h2>
            {seats.length ? (
              <ul className={ticket.seatChips} aria-label="Selected seats">
                {seats.map((seat) => (
                  <li key={seat}>{seatName(seat)}</li>
                ))}
              </ul>
            ) : (
              <p className={styles.muted}>No seats selected</p>
            )}
          </div>
          {unavailableSeats.length > 0 && (
            <Alert tone="danger">
              {unavailableSeats.map(seatName).join(', ')} {unavailableSeats.length === 1 ? 'is' : 'are'} no longer available. Please go back and choose again.
            </Alert>
          )}
          {handoff ? (
            <p className={styles.muted}>Next, your seats are held while you sign in (or continue as a guest) and pay securely.</p>
          ) : (
            <div>
              <h2 className={ticket.label}>Contact details</h2>
              <TextField
                label="Email for Ticket Receipt"
                type="email"
                autoComplete="email"
                value={email}
                error={tried && !validEmail(email) ? 'Enter a valid email address.' : undefined}
                onChange={(e) => setEmail(e.target.value)}
              />
              <TextField
                label="Kuwait Mobile Number"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                icon="+965"
                value={mobile}
                error={tried && !validMobile(mobile) ? 'Enter an 8 digit mobile number.' : undefined}
                onChange={(e) => setMobile(e.target.value)}
              />
            </div>
          )}
        </Panel>

        <Ticket tone="violet" className={ticket.pay} aria-label="Payment summary">
          <header className={styles.ticketHead}>
            <p className={styles.brand}>Payment</p>
            <h2 className={styles.ticketTitle}>Price Breakdown</h2>
          </header>
          {pricing === 'loading' && <Spinner size="inline" label="Loading ticket prices" />}
          {!price && pricing !== 'loading' && <p className={styles.muted}>Ticket prices are not available yet. The server confirms the amount before payment.</p>}
          <div className={ticket.rows}>
            {lines.map((line) => (
              <p key={line.section} className={ticket.row}>
                <span>
                  {line.section} × {line.seats.length}
                  <small>
                    {line.seats.map(seatName).join(', ')} @ {money(line.unit)}
                  </small>
                </span>
                <span>{money(line.subtotal)}</span>
              </p>
            ))}
            <p className={ticket.row}>
              <span>Ticket subtotal ({seats.length})</span>
              <span>{price ? money(price.seats) : 'Not available'}</span>
            </p>
            <p className={ticket.row}>
              <span>Online Booking Fee</span>
              <span>{price && price.fee !== null ? money(price.fee) : 'Added by the server'}</span>
            </p>
          </div>
          <TicketTear />
          <p className={ticket.totalRow}>
            <span>Total Payable</span>
            <strong>{total ?? 'Confirmed after seat hold'}</strong>
          </p>
          <p className={styles.muted}>The booking fee and the final payable amount are confirmed by the server after your seats are held. This page only shows the ticket subtotal.</p>
          <div className={styles.stub}>
            {handoff?.error && <Alert tone="danger">{handoff.error}</Alert>}
            {handoff?.held && (
              <Alert tone="warning" title="Your seats are already being held">
                Continue to sign in or use the guest login. Holding them again would reserve a second set of seats.
              </Alert>
            )}
            {handoff?.held ? (
              <>
                <ButtonLink to={handoff.held.continueTo}>Continue your booking</ButtonLink>
                <Button variant="ghost" onClick={handoff.held.onStartOver}>
                  Start over with new seats
                </Button>
              </>
            ) : (
            <Button type="submit" loading={Boolean(handoff?.busy)} disabled={seats.length === 0 || unavailableSeats.length > 0 || (handoff ? !handoff.ready || Boolean(handoff.busy) : false)}>
              {handoff ? (handoff.busy ? 'Checking seats…' : 'Continue') : total ? `Pay ${total}` : 'Continue to Payment'}
            </Button>
            )}
            <ButtonLink variant="secondary" to={back}>
              Back to Seats
            </ButtonLink>
          </div>
          <span className={styles.barcode} aria-hidden="true" />
        </Ticket>
      </form>
    </BookingFrame>
  )
}
