import { Info, MapPin } from 'lucide-react'
import type { MovieDetail, Schedule, Showtime } from '@/api/types'
import banner from '@/assets/design/lobby-banner.jpg'
import { Badge, Button, ButtonLink, Chips, EmptyState, PageBanner, Panel, Ticket, TicketTear } from '@/components/ui'
import { CategoryPicker, type Category } from '@/features/booking/CategoryPicker'
import { money } from '@/features/booking/types'
import { venue } from '@/content/site'
import { Poster } from '@/features/movies/Poster'
import { SnapshotNotice } from '@/features/movies/SnapshotNotice'
import { formatDay, formatRunTime, formatTime } from '@/lib/format'
import { hasExperienceData, isStandardSession, isUnclassified, isVipSession } from '@/lib/sessions'
import { SessionList } from './SessionList'
import styles from './SelectShowtime.module.css'

interface Props {
  detail: MovieDetail
  schedule: Schedule
  selected?: Showtime
  category: Category
  /** Per-format prices, when the server can supply them. */
  prices?: { standard: number; vip: number }
  /** Ticket categories the live service offers for the selected session. */
  offered?: Partial<Record<Category, string>>
  /** Free seats per category from the live seat plan. */
  availability?: Partial<Record<Category, number>>
  notice?: { tone: 'info' | 'error'; text: string }
  onFilter: (key: 'date' | 'session' | 'cat', value: string) => void
  seatsHref: (session: Showtime) => string
}

export function SelectShowtimeView({ detail, schedule, selected, category, prices, offered, availability, notice, onFilter, seatsHref }: Props) {
  const { movie } = detail
  const sessions = schedule.movies[0]?.sessions ?? []
  // Without screen/experience data from the service, sessions are one plain list rather than an invented split.
  const groups: { name: string; tag?: string; price?: number; items: Showtime[] }[] = hasExperienceData(sessions)
    ? [
        { name: 'Standard', tag: 'Standard', price: prices?.standard, items: sessions.filter(isStandardSession) },
        { name: 'VIP Luxury Lounge', tag: 'Recliner', price: prices?.vip, items: sessions.filter(isVipSession) },
        { name: 'Showtimes', items: sessions.filter(isUnclassified) },
      ].filter((group) => group.items.length > 0)
    : [{ name: 'Showtimes', items: sessions }].filter((group) => group.items.length > 0)

  return (
    <div className={styles.layout}>
      <div className={styles.film}>
        <Ticket tone="violet" aria-label="Selected movie">
          <p className={styles.passHead}>SKY Cinemas • Admit one • Movie pass</p>
          <div className={styles.poster}>
            <Poster src={movie.posterUrl} title={movie.title} />
            {movie.rating && <span className={styles.passRating}>{movie.rating}</span>}
          </div>
          <TicketTear />
          <div className={styles.passBody}>
            <h2>{movie.title}</h2>
            {(movie.genre || movie.runTimeMinutes) && (
              <p>
                <strong>Genre:</strong> {movie.genre}
                {movie.genre && movie.runTimeMinutes ? ' • ' : ''}
                <span className={styles.nowrap}>{formatRunTime(movie.runTimeMinutes)}</span>
              </p>
            )}
            <p>{movie.language}</p>
            {detail.synopsis && <p className={styles.synopsis}>{detail.synopsis}</p>}
            <div className={styles.passFoot}>
              {movie.rating && (
                <p className={styles.notice}>
                  <Info size={14} aria-hidden="true" /> Age rating {movie.rating}
                </p>
              )}
              <span className={styles.barcode} aria-hidden="true" />
            </div>
          </div>
        </Ticket>
      </div>

      <div className={styles.main}>
        <PageBanner image={banner} eyebrow="Instant showtimes" title="Select Showtime">
          Choose your preferred date, auditorium format, and screening time at Dalal Complex.
        </PageBanner>
        <SnapshotNotice asOf={schedule.snapshotAsOf} />
        {schedule.dates.length === 0 ? (
          <EmptyState title="No upcoming shows for this movie" />
        ) : (
          <>
            <section>
              <h2 className={styles.heading}>Select Date</h2>
              <Chips
                label="Date"
                value={schedule.date ?? ''}
                options={schedule.dates.map((date) => ({ value: date, label: formatDay(date) }))}
                onChange={(date) => onFilter('date', date)}
              />
            </section>
            <Panel tone="cool" edge="cyan">
              <div className={styles.cinema}>
                <MapPin size={20} aria-hidden="true" />
                <div>
                  <strong>{venue.title}</strong>
                  <p className={styles.muted}>{venue.street}</p>
                </div>
                <Badge tone="success">Selected Cinema</Badge>
              </div>
              {groups.map((group) => (
                <section key={group.name} className={styles.group}>
                  <h3>
                    {group.name} <span>{group.price === undefined ? '' : money(group.price)}</span>{' '}
                    {group.tag && <Badge tone="info">{group.tag}</Badge>}
                  </h3>
                  <SessionList sessions={group.items} selectedId={selected?.sessionId} onSelect={(s) => onFilter('session', s.sessionId)} />
                </section>
              ))}
            </Panel>
            <CategoryPicker
              vip={selected !== undefined && isVipSession(selected)}
              category={category}
              offered={offered}
              availability={availability}
              notice={notice}
              onCategory={(value) => onFilter('cat', value)}
            />
            <Panel edge="gold" className={styles.confirm}>
              <p>
                <span className={styles.muted}>Selected Screening</span>
                <br />
                <strong>
                  {selected
                    ? [formatDay(schedule.date ?? ''), formatTime(selected.startsAt), selected.screen].filter(Boolean).join(' • ')
                    : 'Choose a time above'}
                </strong>
              </p>
              {selected ? (
                <ButtonLink to={seatsHref(selected)}>Continue to Seat Selection →</ButtonLink>
              ) : (
                <Button disabled>Continue to Seat Selection →</Button>
              )}
            </Panel>
          </>
        )}
      </div>
    </div>
  )
}
