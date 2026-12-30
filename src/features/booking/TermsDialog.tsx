import { Modal } from '@/components/ui'
import { termsClauses } from '@/content/legal'
import styles from './Booking.module.css'

/** The Terms & Conditions as a pop-up, so the visitor reads them without leaving the seat page (seats and showtime stay as they are). */
export function TermsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} title="Terms & Conditions" onClose={onClose} wide>
      <ol className={styles.termsList}>
        {termsClauses.map((clause) => (
          <li key={clause.key}>
            <h3>{clause.heading}</h3>
            <p>{clause.text}</p>
          </li>
        ))}
      </ol>
    </Modal>
  )
}
