import { Ban, Baby, Clock, Ticket, Users } from 'lucide-react'
import { Panel } from '@/components/ui'
import { cx } from '@/components/ui/cx'
import { seatTerms } from '@/content/copy'
import styles from './SeatTerms.module.css'

/** A short heading and icon for each rule, in the order of `seatTerms`. The rule text itself is never changed. */
const marks = [
  { title: 'Collect your tickets', icon: Ticket },
  { title: 'Collect on time', icon: Clock },
  { title: 'All sales are final', icon: Ban },
  { title: 'Everyone needs a ticket', icon: Baby },
  { title: 'Family seating area', icon: Users, important: true },
] as const

/** The seat booking rules as scannable cards: a heading first, the full rule underneath, the strictest one highlighted. */
export function SeatTerms() {
  return (
    <Panel edge="violet" id="seat-terms" aria-labelledby="seat-terms-title">
      <header className={styles.head}>
        <h2 id="seat-terms-title" className={styles.title}>
          Seat Booking Terms &amp; Conditions
        </h2>
        <p className={styles.lead}>Please read these before you continue. By ticking “I agree” you accept them.</p>
      </header>
      <ol className={styles.list}>
        {seatTerms.map((term, index) => {
          const mark = marks[index]
          const Icon = mark?.icon ?? Ticket
          return (
            <li key={term} className={cx(styles.item, mark && 'important' in mark && styles.important)}>
              <span className={styles.icon} aria-hidden="true">
                <Icon size={18} />
              </span>
              <div>
                <h3 className={styles.itemTitle}>{mark?.title ?? `Rule ${index + 1}`}</h3>
                <p className={styles.text}>{term}</p>
              </div>
            </li>
          )
        })}
      </ol>
    </Panel>
  )
}
