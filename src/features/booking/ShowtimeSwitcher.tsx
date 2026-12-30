import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { CalendarClock, ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { scheduleQuery } from '@/api/queries'
import { Chips, EmptyState, Skeleton } from '@/components/ui'
import { toBooking } from '@/config/routes'
import { SessionList } from '@/features/showtimes/SessionList'
import { formatDay } from '@/lib/format'
import { isVipSession } from '@/lib/sessions'
import styles from './Booking.module.css'
import type { BookingContext } from './types'

type Props = { context: BookingContext; category: 'general' | 'family' }

/**
 * Lets the visitor look at another date or showtime of the same film from the seat page, to compare seat availability. The ticket
 * category stays as it is (a VIP show only offers VIP times, a Standard show only Standard ones). Choosing a time opens that
 * showtime's seat map with no seats selected: seats of one showtime never carry over to another. The times are read only when the
 * panel is opened.
 */
export function ShowtimeSwitcher({ context, category }: Props) {
  const [open, setOpen] = useState(false)
  return (
    <div className={styles.switcher}>
      <button type="button" className={styles.switcherToggle} aria-expanded={open} aria-controls="showtime-switcher" onClick={() => setOpen(!open)}>
        <CalendarClock size={16} aria-hidden="true" />
        <span>Change date or showtime</span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      {open && <SwitcherBody context={context} category={category} />}
    </div>
  )
}

/** Mounted only when the panel is open, so the schedule is not requested until it is needed. */
function SwitcherBody({ context, category }: Props) {
  const [date, setDate] = useState(context.date)
  const query = useQuery({ ...scheduleQuery({ movieId: context.movieId, date }), placeholderData: keepPreviousData })
  const sessions = (query.data?.movies[0]?.sessions ?? []).filter((session) => isVipSession(session) === context.isVip)
  const shownDate = query.data?.date ?? date

  return (
    <div id="showtime-switcher" className={styles.switcherBody}>
      {query.isPending ? (
        <div role="status" aria-busy="true" aria-label="Loading showtimes">
          <Skeleton height="2.5rem" radius="var(--radius-pill)" />
          <div className={styles.switcherGap} />
          <Skeleton height="3.2rem" radius="var(--radius-md)" />
        </div>
      ) : query.isError && !query.data ? (
        <p role="alert" className={styles.muted}>
          The showtimes could not be loaded.{' '}
          <button type="button" className={styles.termsLink} onClick={() => void query.refetch()}>
            Try again
          </button>
        </p>
      ) : (
        <>
          <div className={styles.field}>
            <p className={styles.fieldLabel}>Show Date</p>
            <Chips
              label="Show Date"
              value={shownDate}
              options={(query.data?.dates ?? [context.date]).map((value) => ({ value, label: formatDay(value) }))}
              onChange={setDate}
            />
          </div>
          <div className={styles.field}>
            <p className={styles.fieldLabel}>Show Time</p>
            {sessions.length === 0 ? (
              <EmptyState title="No other showtimes on this date" />
            ) : (
              <SessionList
                sessions={sessions}
                selectedId={shownDate === context.date ? context.sessionId : undefined}
                hrefFor={(session) =>
                  toBooking('seats', { sessionId: session.sessionId, movieId: context.movieId, date: shownDate }, context.isVip ? {} : { cat: category })
                }
              />
            )}
          </div>
          <p className={styles.muted}>Your ticket category stays the same. Seats are chosen again for the new showtime.</p>
        </>
      )}
    </div>
  )
}
