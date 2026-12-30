import { Armchair, Check, Clapperboard, CreditCard, Ticket, type LucideIcon } from 'lucide-react'
import { cx } from './cx'
import styles from './Stepper.module.css'

/** One small icon for each step of the booking: movie, seats, payment, confirmation. */
const icons: readonly LucideIcon[] = [Clapperboard, Armchair, CreditCard, Ticket]

/**
 * The booking progress bar. Finished steps show a tick, the current step glows, later steps stay dim. On a phone only the current step
 * keeps its name, so the whole bar fits in one row; the others are circles joined by the progress line.
 */
export function Stepper({ steps, current }: { steps: readonly string[]; current: number }) {
  return (
    <ol className={styles.steps} aria-label="Booking progress">
      {steps.map((step, index) => {
        const Icon = icons[index]
        const done = index < current
        return (
          <li
            key={step}
            aria-current={index === current ? 'step' : undefined}
            className={cx(styles.step, index === current && styles.current, done && styles.done)}
          >
            <span className={styles.dot} aria-hidden="true">
              {done ? <Check size={14} strokeWidth={3} /> : Icon ? <Icon size={14} /> : index + 1}
            </span>
            <span className={styles.label}>{step}</span>
            <span className="visually-hidden">{done ? ' (completed)' : index === current ? ' (current step)' : ' (upcoming)'}</span>
          </li>
        )
      })}
    </ol>
  )
}
