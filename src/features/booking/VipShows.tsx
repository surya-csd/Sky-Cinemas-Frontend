import { useQuery } from '@tanstack/react-query'
import { Crown, Moon } from 'lucide-react'
import { Link } from 'react-router'
import { vipShowsQuery } from '@/api/queries'
import { Skeleton } from '@/components/ui/Skeleton'
import { formatDay, formatTime } from '@/lib/format'
import { classifyShowtime } from '@/lib/sessions'
import { bookingEntryHref } from './bookingEntry'
import styles from './VipShows.module.css'

/**
 * The live VIP showtimes, in the style of the Showtimes page's bottom bar. Every film's VIP shows are listed; picking a film in
 * the form narrows the list to it. A pill goes straight to the seat map, since a VIP show has no category to pick. Nothing is
 * drawn when there is no VIP showtime (or the service cannot be read).
 */
export function VipShows({ movieId = '' }: { movieId?: string }) {
  const query = useQuery(vipShowsQuery)
  if (query.isPending) {
    return (
      <div className={styles.wrap} aria-hidden="true">
        <Skeleton width="100%" height="2.5rem" radius="var(--radius-pill)" />
      </div>
    )
  }
  const shows = (query.data ?? []).filter((show) => movieId === '' || show.movieId === movieId)
  if (shows.length === 0) return null
  return (
    <div className={styles.wrap}>
      <p className={styles.title}>
        <Crown size={13} aria-hidden="true" /> VIP showtimes
      </p>
      <ul className={styles.list}>
        {shows.map(({ session, date, movieId: id, title }) => (
          <li key={session.sessionId}>
            <Link
              to={bookingEntryHref(session, { sessionId: session.sessionId, movieId: id, date })}
              className={styles.pill}
              aria-label={`VIP, ${title}, ${formatDay(date)}, ${formatTime(session.startsAt)}. Select seats`}
            >
              <Crown size={12} aria-hidden="true" />
              <span className={styles.film}>{title}</span>
              <span>{formatDay(date)}</span>
              <strong>{formatTime(session.startsAt)}</strong>
              {classifyShowtime(session).lateNight && <Moon size={12} aria-label="Late Night" />}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
