import type { SeatLayout } from './types'
import styles from '../Booking.module.css'

/** Only states that exist in this layout are listed, and only with meanings the backend data supports. */
export function SeatLegend({ layout, vip = false }: { layout: SeatLayout; vip?: boolean }) {
  const states = new Set([...layout.seats.values()].map(({ seat }) => seat.state))
  return (
    <ul className={styles.legend} aria-label="Seat legend">
      <li data-seat="general">{vip ? 'VIP lounger' : 'Available'}</li>
      <li data-seat="selected">Selected</li>
      {states.has('sold') && <li data-seat="taken">Booked</li>}
      {(states.has('blocked') || states.has('unknown')) && <li data-seat="blocked">Not available</li>}
    </ul>
  )
}
