import { CalendarDays, CircleCheck, Printer } from 'lucide-react'
import { formatKWD } from '@/lib/currency'
import { FocusHeader } from '@/components/layout/FocusHeader'
import { Page } from '@/components/layout/Page'
import { bookingSteps, step } from './steps'
import { Badge, Button, ButtonLink, Panel, Stepper } from '@/components/ui'
import type { ConfirmedBooking } from '@/api/mvc/confirmation'
import { paths } from '@/config/routes'
import { Poster } from '@/features/movies/Poster'
import styles from './ConfirmedView.module.css'

/** A booking the server itself confirmed (payment captured and Vista booked), in the React design. Every value is the server's own text. */
export function ConfirmedView({ booking }: { booking: ConfirmedBooking }) {
  const ticketLine = [booking.quantity && `${booking.quantity} ticket${Number(booking.quantity) === 1 ? '' : 's'}`, booking.ticketType].filter(Boolean).join(' · ')
  return (
    <>
      <FocusHeader center={<Stepper steps={bookingSteps} current={step.confirmation} />} right={<Badge tone="success">Booking Confirmed</Badge>} />
      <Page title="Booking Confirmed" bare size="narrow">
        <Panel edge="none" className={styles.hero}>
          <CircleCheck size={48} className={styles.tick} aria-hidden="true" />
          <h1>Booking confirmed</h1>
          <p className={styles.muted}>Please carry your Booking ID on arrival.</p>
        </Panel>

        <Panel edge="gold" className={styles.ticket}>
          <div className={styles.top}>
            <div className={styles.poster}>
              <Poster src={booking.posterUrl} title={booking.title} />
            </div>
            <div className={styles.film}>
              <p className={styles.reference}>
                <span>Booking ID</span>
                <strong>{booking.bookingId}</strong>
              </p>
              <h2>{booking.title}</h2>
              {booking.info.length > 0 && <p className={styles.muted}>{booking.info.join(' • ')}</p>}
              {ticketLine && <p className={styles.line}>{ticketLine}</p>}
            </div>
            {booking.qrUrl && (
              <figure className={styles.qr}>
                <img src={booking.qrUrl} alt={`QR code for booking ${booking.bookingId}`} />
                <figcaption>Show at the cinema</figcaption>
              </figure>
            )}
          </div>

          {booking.facts.length > 0 && (
            <dl className={styles.facts} aria-label="Show details">
              {booking.facts.map((fact) => (
                <div key={fact.label}>
                  <dt>{fact.label}</dt>
                  <dd>{fact.value}</dd>
                </div>
              ))}
            </dl>
          )}

          <div className={styles.totals}>
            {booking.cost && (
              <p>
                <span>Tickets</span>
                <strong>{booking.cost}</strong>
              </p>
            )}
            {booking.food.map((item) => (
              <p key={item.name}>
                <span>{item.name}</span>
                <strong>{formatKWD(item.price)}</strong>
              </p>
            ))}
            {booking.grandTotal && (
              <p className={styles.grand}>
                <span>Grand total</span>
                <strong>{formatKWD(booking.grandTotal)}</strong>
              </p>
            )}
          </div>
        </Panel>

        {booking.payment.length > 0 && (
          <Panel edge="none" className={styles.payment}>
            <h2>Payment details</h2>
            <dl>
              {booking.payment.map((row) => (
                <div key={row.label}>
                  <dt>{row.label}</dt>
                  <dd>{row.value}</dd>
                </div>
              ))}
            </dl>
            {booking.contactNote && <p className={styles.muted}>{booking.contactNote}</p>}
          </Panel>
        )}

        <div className={styles.actions}>
          <Button variant="secondary" onClick={() => window.print()}>
            <Printer size={16} aria-hidden="true" /> Print ticket
          </Button>
          <ButtonLink to={paths.showtimes} variant="secondary">
            <CalendarDays size={16} aria-hidden="true" /> Book another
          </ButtonLink>
          <ButtonLink to={paths.home}>Back to Home</ButtonLink>
        </div>
      </Page>
    </>
  )
}
