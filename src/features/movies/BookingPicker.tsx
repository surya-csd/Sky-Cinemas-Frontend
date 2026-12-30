import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Clock, Ticket } from 'lucide-react'
import { useEffect } from 'react'
import { useLocation, useSearchParams } from 'react-router'
import { toApiError } from '@/api/errors'
import { categoriesQuery, scheduleQuery } from '@/api/queries'
import { Button, ButtonLink, Chips, EmptyState, ErrorState, IconTile, Panel, Skeleton, SkeletonButton } from '@/components/ui'
import { env } from '@/config/env'
import { toBooking } from '@/config/routes'
import { CategoryPicker, type Category } from '@/features/booking/CategoryPicker'
import { offeredCategories } from '@/features/booking/offeredCategories'
import { seatPlanCountsQuery } from '@/features/booking/seatPlanCounts'
import { categoryAvailability } from '@/features/booking/seatLayout/selection'
import { SessionList } from '@/features/showtimes/SessionList'
import { formatDay } from '@/lib/format'
import { isVipSession } from '@/lib/sessions'
import { missingChoice } from './bookingChoice'
import styles from './MovieDetailsPage.module.css'

function PickerSkeleton() {
  return (
    <div className={styles.sessions} role="status" aria-busy="true" aria-label="Loading showtimes">
      <div className={styles.pickerSkeletonRow} aria-hidden="true">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} width="5.5rem" height="2.75rem" radius="var(--radius-pill)" />
        ))}
      </div>
      <div className={styles.pickerSkeletonRow} aria-hidden="true">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} width="7rem" height="3.5rem" radius="var(--radius-md)" />
        ))}
      </div>
      <SkeletonButton width="14rem" />
    </div>
  )
}

/**
 * The booking entry on the movie page: date, showtime, ticket category (Standard shows only) and one button that goes straight to
 * the seat map. The choice lives in the address (`date`, `session`, `cat`), so Back from the seat page restores it. Categories come
 * from the live booking service for the chosen show; none is pre-selected unless the service offers exactly one.
 */
export function BookingPicker({ movieId }: { movieId: string }) {
  const [params, setParams] = useSearchParams()
  const { hash, key } = useLocation()
  const date = params.get('date') ?? undefined
  const sessionId = params.get('session') ?? ''
  const query = useQuery({ ...scheduleQuery({ movieId, date }), placeholderData: keepPreviousData })
  const sessions = query.data?.movies[0]?.sessions ?? []
  const session = sessions.find((item) => item.sessionId === sessionId)
  const vip = session !== undefined && isVipSession(session)
  // Categories are read live once a showtime is chosen. A VIP show is one class of seat: it asks nothing.
  const categories = useQuery({ ...categoriesQuery(sessionId), enabled: sessionId !== '' && session !== undefined && !vip, retry: false })
  const offered = offeredCategories(categories.data)
  const offeredKeys = (['general', 'family'] as const).filter((key) => offered?.[key] !== undefined)
  const plan = useQuery({ ...seatPlanCountsQuery(sessionId), enabled: env.seatPlanApi && sessionId !== '' && session !== undefined && !vip })
  const fromAddress = params.get('cat') === 'family' ? 'family' : params.get('cat') === 'general' ? 'general' : null
  // The category is the visitor's own choice, or the only one the service offers.
  const category: Category | null =
    fromAddress && offeredKeys.includes(fromAddress) ? fromAddress : offeredKeys.length === 1 ? (offeredKeys[0] ?? null) : null
  const categoriesLoading = !vip && session !== undefined && categories.isPending
  const categoriesFailed = !vip && session !== undefined && categories.isError
  const hint = missingChoice({ sessionChosen: session !== undefined, needsCategory: !vip, categoryChosen: category !== null, categoriesLoading })
  const ready = hint === null && !categoriesFailed
  const set = (changes: Record<string, string | null>) =>
    setParams(
      (current) => {
        for (const [key, value] of Object.entries(changes)) {
          if (value === null) current.delete(key)
          else current.set(key, value)
        }
        return current
      },
      { replace: true, preventScrollReset: true },
    )
  // Arriving from a Book Now button (or the header's Book Tickets) lands on this section.
  const loaded = !query.isPending
  useEffect(() => {
    if (hash === '#book' && loaded) document.getElementById('book')?.scrollIntoView({ block: 'start' })
  }, [hash, key, loaded])
  const date_ = query.data?.date ?? ''
  const goLabel = 'GO TO SEAT SELECTION'

  return (
    <section id="book" className={styles.book} aria-labelledby="book-heading">
      <h2 className={styles.heading} id="book-heading">
        <IconTile>
          <Clock size={18} />
        </IconTile>
        Book Your Tickets
      </h2>
      <Panel edge="cyan">
        {query.isPending ? (
          <PickerSkeleton />
        ) : query.isError && !query.data ? (
          <ErrorState message={toApiError(query.error).message} onRetry={() => void query.refetch()} />
        ) : !query.data || query.data.dates.length === 0 ? (
          <EmptyState title="No upcoming shows for this movie" />
        ) : (
          <div className={styles.sessions}>
            <div className={styles.field}>
              <p className={styles.fieldLabel} id="show-date-label">Show Date</p>
              <Chips
                label="Show Date"
                value={query.data.date ?? ''}
                options={query.data.dates.map((value) => ({ value, label: formatDay(value) }))}
                onChange={(value) => set({ date: value, session: null, cat: null })}
              />
            </div>
            <div className={styles.field}>
              <p className={styles.fieldLabel} id="show-time-label">Show Time</p>
              {sessions.length === 0 ? (
                <EmptyState title="No showtimes on this date" />
              ) : (
                <SessionList sessions={sessions} selectedId={sessionId} onSelect={(item) => set({ session: item.sessionId, cat: null })} />
              )}
            </div>
            {session && !vip && (
              <CategoryPicker
                category={category}
                onCategory={(value) => set({ cat: value })}
                availability={plan.data ? categoryAvailability(plan.data) : undefined}
                offered={offered}
                notice={
                  categoriesFailed
                    ? { tone: 'error', text: toApiError(categories.error).message }
                    : categoriesLoading
                      ? { tone: 'info', text: 'Checking the ticket categories for this show…' }
                      : undefined
                }
              />
            )}
            {categoriesFailed && (
              <Button variant="secondary" onClick={() => void categories.refetch()}>
                Try again
              </Button>
            )}
            <div className={styles.goRow}>
              {ready && session ? (
                <ButtonLink to={toBooking('seats', { sessionId: session.sessionId, movieId, date: date_ }, vip || !category ? {} : { cat: category })}>
                  <Ticket size={16} aria-hidden="true" /> {goLabel} →
                </ButtonLink>
              ) : (
                <Button disabled>
                  <Ticket size={16} aria-hidden="true" /> {goLabel} →
                </Button>
              )}
              {hint && (
                <p className={styles.pickerHint} role="status">
                  {hint}
                </p>
              )}
            </div>
          </div>
        )}
      </Panel>
    </section>
  )
}
