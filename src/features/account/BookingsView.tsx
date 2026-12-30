import { useState } from 'react'
import { formatKWD } from '@/lib/currency'
import { resendConfirmation, type AccountBooking } from '@/api/mvc/myAccount'
import { Badge, Button, EmptyState, Panel, useToast } from '@/components/ui'
import { AccountShell } from './AccountShell'
import styles from './Account.module.css'

export function BookingsView({ name, bookings }: { name: string; bookings: AccountBooking[] }) {
  const notify = useToast()
  const [sending, setSending] = useState<string | null>(null)

  const resend = async (kind: 'sms' | 'mail', booking: AccountBooking) => {
    if (sending) return
    setSending(`${kind}-${booking.infoId}`)
    const ok = await resendConfirmation(kind, booking.infoId)
    setSending(null)
    if (ok) notify(kind === 'sms' ? 'The SMS was sent.' : 'The e-mail was sent.', 'success')
    else notify(kind === 'sms' ? 'We could not send the SMS. Please try again.' : 'We could not send the e-mail. Please try again.', 'warning')
  }

  return (
    <AccountShell title="Booking History" name={name}>
      <header>
        <h1>Booking History</h1>
        <p className={styles.muted}>Your cinema tickets at Dalal Complex.</p>
      </header>
      {bookings.length === 0 && <EmptyState title="No booking history available" />}
      {bookings.map((booking) => (
        <Panel key={booking.id || booking.infoId} edge="violet" className={styles.row}>
          <div className={styles.grow}>
            <p className={styles.muted}>
              Transaction {booking.id} {booking.cancelled && <Badge tone="info">Cancelled</Badge>}
            </p>
            <h2>{booking.movie}</h2>
            <p className={styles.muted}>{booking.showTime}</p>
            <p className={styles.muted}>
              {booking.quantity} {booking.quantity === '1' ? 'ticket' : 'tickets'} • Seats {booking.seats} • {formatKWD(booking.amount, booking.amount)}
              {booking.payment && ` • ${booking.payment}`}
            </p>
            <p className={styles.muted}>Booked {booking.bookedAt}</p>
          </div>
          {booking.infoId && (
            <div className={styles.actions}>
              <Button variant="secondary" loading={sending === `sms-${booking.infoId}`} onClick={() => void resend('sms', booking)}>
                Resend SMS
              </Button>
              <Button variant="secondary" loading={sending === `mail-${booking.infoId}`} onClick={() => void resend('mail', booking)}>
                Resend E-mail
              </Button>
            </div>
          )}
        </Panel>
      ))}
    </AccountShell>
  )
}
