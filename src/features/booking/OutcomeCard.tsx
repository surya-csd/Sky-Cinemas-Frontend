import { CalendarClock, CircleCheck } from 'lucide-react'
import type { ReactNode } from 'react'
import { ButtonLink, TicketTear } from '@/components/ui'
import styles from './OutcomeCard.module.css'

interface Props {
  tone: 'cancelled' | 'expired'
  title: string
  /** The server's own wording. */
  message: string
  primary: { to: string; label: string }
  secondary?: { to: string; label: string }
  children?: ReactNode
}

/** A cinematic result screen for a booking that ended without payment: a ticket-style card with the outcome and the way back. */
export function OutcomeCard({ tone, title, message, primary, secondary }: Props) {
  const Icon = tone === 'cancelled' ? CircleCheck : CalendarClock
  return (
    <section className={styles.stage} aria-labelledby="outcome-title">
      <div className={styles.card}>
        <span className={`${styles.badge} ${tone === 'cancelled' ? styles.cancelled : styles.expired}`} aria-hidden="true">
          <Icon size={34} />
        </span>
        <h1 id="outcome-title" className={styles.title}>
          {title}
        </h1>
        <p className={styles.message} role="status">
          {message}
        </p>
        <TicketTear />
        <p className={styles.note}>Nothing was charged. Your seats are free for other guests again, and you can choose new ones whenever you like.</p>
        <div className={styles.actions}>
          <ButtonLink to={primary.to}>{primary.label}</ButtonLink>
          {secondary && (
            <ButtonLink variant="secondary" to={secondary.to}>
              {secondary.label}
            </ButtonLink>
          )}
        </div>
      </div>
    </section>
  )
}
