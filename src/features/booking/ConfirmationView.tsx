import { CircleCheck, QrCode } from 'lucide-react'
import { FocusHeader } from '@/components/layout/FocusHeader'
import { Page } from '@/components/layout/Page'
import { Alert, Badge, Button, ButtonLink, Panel, Stepper, useToast } from '@/components/ui'
import { venue } from '@/content/site'
import { paths } from '@/config/routes'
import { bookingSteps, screeningLine, step } from './steps'
import styles from './ConfirmationView.module.css'
import { money, seatName, type BookingContext } from './types'

export interface Confirmation {
  reference: string
  context: BookingContext
  seats: string[]
  amount: number
}

/** `booking` is null unless one has been confirmed by the server. The browser never decides that. */
export function ConfirmationView({ booking }: { booking: Confirmation | null }) {
  const notify = useToast()

  return (
    <>
      <FocusHeader center={<Stepper steps={bookingSteps} current={step.confirmation} />} right={<Badge tone="success">Booking Confirmation</Badge>} />
      <Page title="Booking Confirmation" bare size="narrow">
        <Panel edge="none" className={styles.card}>
          {booking ? (
            <>
              <CircleCheck size={44} className={styles.tick} aria-hidden="true" />
              <h1>Booking Preview Confirmed</h1>
              <p className={styles.muted}>This is a fictional prototype confirmation. No real ticket has been issued.</p>
            </>
          ) : (
            <>
              <h1>No confirmed booking</h1>
              <Alert tone="warning">
                Online booking is not connected yet, so there is no ticket to show. Nothing has been charged.
              </Alert>
            </>
          )}
        </Panel>
        {booking && (
          <Panel edge={booking.context.isVip ? 'violet' : 'gold'} className={styles.ticket}>
            <div>
              <p className={styles.reference}>
                <span>Booking reference</span> <strong>{booking.reference}</strong>
              </p>
              <h2>{booking.context.title}</h2>
              <p className={styles.muted}>{venue.title}</p>
              <p>{screeningLine(booking.context)}</p>
              <dl className={styles.facts}>
                <div>
                  <dt>Seats</dt>
                  <dd>{booking.seats.map(seatName).join(', ')}</dd>
                </div>
                <div>
                  <dt>Amount</dt>
                  <dd>{money(booking.amount)}</dd>
                </div>
              </dl>
            </div>
            <figure className={styles.qr}>
              <QrCode size={96} aria-hidden="true" />
              <figcaption>Digital Ticket QR (sample)</figcaption>
            </figure>
          </Panel>
        )}
        <div className={styles.actions}>
          {booking && (
            <Button variant="secondary" onClick={() => notify('Ticket preview is not available yet.')}>
              Ticket Visual Preview
            </Button>
          )}
          <ButtonLink to={paths.home}>Back to Home</ButtonLink>
        </div>
      </Page>
    </>
  )
}
