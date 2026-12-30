import { memo } from 'react'
import { cx } from '@/components/ui/cx'
import styles from '../SeatMap.module.css'
import extra from './SeatLayout.module.css'
import { seatName } from '../types'
import type { LayoutSeat } from './types'

interface Props {
  seat: LayoutSeat
  areaLabel: string
  /** The seat's area matches the ticket category being bought. */
  allowed: boolean
  chosen: boolean
  accessible: boolean
  vip?: boolean
  onToggle: (key: string) => void
}

/** One seat. Memoised: toggling a seat re-renders only the seats whose own props changed. */
export const SeatItem = memo(function SeatItem({ seat, areaLabel, allowed, chosen, accessible, vip = false, onToggle }: Props) {
  const selectable = seat.state === 'available' && allowed
  const other = seat.state === 'available' && !allowed
  const note =
    seat.state === 'sold' ? ', booked' : seat.state === 'blocked' ? ', not available' : seat.state === 'unknown' ? ', unavailable' : other ? ', different ticket category' : ''
  return (
    <button
      type="button"
      data-seat={seat.key}
      data-state={chosen ? 'selected' : other ? 'other' : seat.state}
      data-col={seat.column}
      data-style={seat.style}
      data-status={seat.status ?? undefined}
      className={cx(styles.seat, vip && styles.lounger, extra.seat, seat.state === 'sold' && styles.taken, (seat.state === 'blocked' || seat.state === 'unknown' || other) && styles.blocked, seat.state === 'unknown' && extra.unknown, chosen && styles.selected)}
      disabled={!selectable && !chosen}
      aria-pressed={chosen}
      title={accessible && selectable ? 'Accessible seat' : undefined}
      aria-label={`${areaLabel} seat ${seatName(seat.key)}${accessible && selectable ? ', accessible seat' : ''}${chosen ? ', selected' : ''}${note}`}
      onClick={() => onToggle(seat.key)}
    >
      {vip ? (
        <svg viewBox="0 0 44 58" className={styles.chair} aria-hidden="true">
          <rect x="0.8" y="20" width="5" height="22" rx="2" className={styles.wood} />
          <rect x="38.2" y="20" width="5" height="22" rx="2" className={styles.wood} />
          <circle cx="3.3" cy="24" r="1.6" className={styles.lamp} />
          <circle cx="40.7" cy="24" r="1.6" className={styles.lamp} />
          <rect x="8" y="2" width="28" height="31" rx="8" />
          <rect x="14" y="7" width="16" height="12" rx="4.5" className={styles.pillow} />
          <path className={styles.tuft} d="M17 23v8M22 23v8M27 23v8" />
          <rect x="5" y="16" width="7" height="28" rx="3.5" />
          <rect x="32" y="16" width="7" height="28" rx="3.5" />
          <rect x="10" y="35" width="24" height="12" rx="5" />
          <rect x="11" y="48" width="22" height="8" rx="4" className={styles.foot} />
          <path className={styles.cross} d="M17 38l10 8M27 38l-10 8" />
        </svg>
      ) : (
        <svg viewBox="0 0 32 32" className={styles.chair} aria-hidden="true">
          <rect x="7" y="2" width="18" height="16" rx="5.5" />
          <rect x="11" y="5" width="10" height="6" rx="3" className={styles.pillow} />
          <rect x="2.5" y="12" width="7" height="14" rx="3.5" />
          <rect x="22.5" y="12" width="7" height="14" rx="3.5" />
          <rect x="6" y="17" width="20" height="9" rx="3.5" />
          <rect x="8" y="27" width="16" height="4" rx="2" className={styles.foot} />
          <path className={styles.cross} d="M11 20l10 4M21 20l-10 4" />
        </svg>
      )}
      <span className={styles.number}>{vip ? `S${seat.number}` : seat.number}</span>
    </button>
  )
})
