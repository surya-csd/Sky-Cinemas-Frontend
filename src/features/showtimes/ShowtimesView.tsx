import { Crown, Moon, X } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import type { MovieDetail, Schedule, Showtime } from '@/api/types'
import banner from '@/assets/design/showtimes-banner.jpg'
import { Badge, Button, Chips, EmptyState, PageBanner, Panel } from '@/components/ui'
import { toMovie, type SessionRef } from '@/config/routes'
import { InlineCategory, InlineVip } from './InlineCategory'
import { MovieMeta } from '@/features/movies/MovieMeta'
import { WatchTrailer } from '@/features/movies/WatchTrailer'
import { Poster } from '@/features/movies/Poster'
import { SnapshotNotice } from '@/features/movies/SnapshotNotice'
import { formatDay, formatTime } from '@/lib/format'
import { venue } from '@/content/site'
import { classifyShowtime, hasExperienceData, isStandardSession, isVipSession } from '@/lib/sessions'
import { useLazyRows } from './useLazyRows'
import { SessionList } from './SessionList'
import styles from './ShowtimesPage.module.css'

type Row = Schedule['movies'][number]
export type Format = 'all' | 'standard' | 'vip'

interface RowProps extends Row {
  detail?: MovieDetail
  date: string
}

export function MovieRow({ movie, sessions, detail, date }: RowProps) {
  const [selected, setSelected] = useState<string>()
  // Each movie card keeps its own choice; a stale id (another date) is simply not found. A Standard showtime opens the category
  // panel, a VIP one a plain "go" panel. Nothing navigates until that panel's button is pressed.
  const chosen = sessions.find((session) => session.sessionId === selected)

  return (
    <Panel tone="cool" edge="violet" className={styles.row} aria-label={movie.title}>
      <Link to={toMovie(movie.id)} className={styles.poster} tabIndex={-1} aria-hidden="true">
        <Poster src={movie.posterUrl} title={movie.title} />
      </Link>
      <div className={styles.info}>
        <div className={styles.head}>
          <h2>
            <Link to={toMovie(movie.id)}>{movie.title}</Link>
          </h2>
          <WatchTrailer trailerId={movie.trailerId ?? null} movieId={movie.id} title={movie.title} className={styles.infoButton} />
        </div>
        <p className={styles.tags}>
          {sessions.some(isStandardSession) && <Badge tone="info">Standard</Badge>}
          {sessions.some(isVipSession) && <Badge tone="warning">VIP Lounge</Badge>}
        </p>
        <MovieMeta movie={movie} />
        {detail?.synopsis && <p className={styles.synopsis}>{detail.synopsis}</p>}
        {detail && detail.directors.length + detail.cast.length > 0 && (
          <p className={styles.facts}>
            {detail.directors.length > 0 && `Director: ${detail.directors.join(', ')}`}
            {detail.cast.length > 0 && ` • Stars: ${detail.cast.slice(0, 3).join(', ')}`}
          </p>
        )}
        <SessionList sessions={sessions} selectedId={chosen?.sessionId} onSelect={(session) => setSelected(session.sessionId)} />
        {chosen &&
          (classifyShowtime(chosen).vip ? (
            <InlineVip key={chosen.sessionId} movieId={movie.id} date={date} session={chosen} />
          ) : (
            <InlineCategory key={chosen.sessionId} movieId={movie.id} date={date} session={chosen} />
          ))}
      </div>
    </Panel>
  )
}

function ToastLabel({ session, title }: { session: Showtime; title: string }) {
  const kind = classifyShowtime(session)
  return (
    <>
      {kind.vip ? <Crown size={12} aria-hidden="true" /> : <Moon size={12} aria-hidden="true" />}
      <span>
        {title} • {formatTime(session.startsAt)} • {kind.vip ? 'VIP' : 'Late Night'}
      </span>
    </>
  )
}

interface Props {
  schedule: Schedule
  format: Format
  onFilter: (key: 'date' | 'format', value: string) => void
  renderRow: (row: Row) => React.ReactNode
  /** When given, each time in the Late & VIP bar links to that movie's showtime page with the session preselected. */
  seatsHref?: (ref: SessionRef, session: Showtime) => string
}

export function ShowtimesView({ schedule, format, onFilter, renderRow, seatsHref }: Props) {
  const [barOpen, setBarOpen] = useState(true)
  const rows = schedule.movies
    .map((row) => ({
      ...row,
      sessions: row.sessions.filter((s) => format === 'all' || (format === 'vip' ? isVipSession(s) : isStandardSession(s))),
    }))
    .filter((row) => row.sessions.length > 0)
  const lazy = useLazyRows(rows.length)
  const highlights = schedule.movies.flatMap((row) =>
    row.sessions.filter((s) => classifyShowtime(s).vip || classifyShowtime(s).lateNight).map((s) => ({ ...s, title: row.movie.title, movieId: row.movie.id })),
  )

  return (
    <>
      <PageBanner image={banner} eyebrow={venue.eyebrow} title="Movie Showtimes">
        Browse the screenings at {venue.name}.
      </PageBanner>
      <SnapshotNotice asOf={schedule.snapshotAsOf} />
      <div className={styles.filters}>
        <Chips
          label="Date"
          value={schedule.date ?? ''}
          options={schedule.dates.map((date) => ({ value: date, label: formatDay(date) }))}
          onChange={(date) => onFilter('date', date)}
        />
        {hasExperienceData(schedule.movies.flatMap((row) => row.sessions)) && (
        <Chips
          label="Format"
          value={format}
          options={[
            { value: 'all', label: 'All' },
            { value: 'standard', label: 'Standard' },
            { value: 'vip', label: 'VIP' },
          ]}
          onChange={(value) => onFilter('format', value)}
        />
        )}
      </div>
      {rows.length === 0 ? <EmptyState title="No shows left for this selection" /> : rows.slice(0, lazy.visible).map(renderRow)}
      {!lazy.done && <div ref={lazy.sentinel} aria-hidden="true" style={{ height: 1 }} />}
      {barOpen && highlights.length > 0 && (
        <aside className={styles.tonight} aria-label="VIP and late night shows">
          <strong>
            <Moon size={14} aria-hidden="true" /> {hasExperienceData(schedule.movies.flatMap((row) => row.sessions)) ? 'Late & VIP' : 'Late night'}
          </strong>
          <ul>
            {highlights.map((s) => (
              <li key={s.sessionId} className={classifyShowtime(s).vip ? styles.vipToast : styles.lateToast}>
                {seatsHref ? (
                  <Link to={seatsHref({ sessionId: s.sessionId, movieId: s.movieId, date: schedule.date ?? '' }, s)}>
                    <ToastLabel session={s} title={s.title} />
                  </Link>
                ) : (
                  <ToastLabel session={s} title={s.title} />
                )}
              </li>
            ))}
          </ul>
          <Button variant="ghost" aria-label="Close" onClick={() => setBarOpen(false)}>
            <X size={14} />
          </Button>
        </aside>
      )}
    </>
  )
}
