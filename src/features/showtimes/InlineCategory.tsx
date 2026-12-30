import { useQuery } from '@tanstack/react-query'
import { ArrowRight, Check, Crown, TriangleAlert, UserRound, Users } from 'lucide-react'
import { useCallback, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { toApiError } from '@/api/errors'
import { categoriesQuery } from '@/api/queries'
import type { Showtime } from '@/api/types'
import { Button, Skeleton } from '@/components/ui'
import { cx } from '@/components/ui/cx'
import { env } from '@/config/env'
import { toBooking } from '@/config/routes'
import { familySeatingNote } from '@/content/copy'
import type { Category } from '@/features/booking/CategoryPicker'
import picker from '@/features/booking/CategoryPicker.module.css'
import { offeredCategories } from '@/features/booking/offeredCategories'
import { categoryAvailability } from '@/features/booking/seatLayout/selection'
import { seatPlanCountsQuery } from '@/features/booking/seatPlanCounts'
import { formatTime } from '@/lib/format'
import styles from './InlineCategory.module.css'

/** Brings a freshly opened panel into view (clear of the sticky bar at the bottom of the page). */
function useRevealOnMount() {
  // A callback ref runs when the panel itself appears, even if a loading placeholder was drawn first.
  return useCallback((element: HTMLDivElement | null) => {
    element?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' })
  }, [])
}

interface Props {
  movieId: string
  date: string
  /** A non-VIP showtime. Mount with `key={session.sessionId}` so a different showtime starts with no category. */
  session: Showtime
}

/**
 * A VIP showtime asks for no category: choosing it only reveals this button, and the visitor goes on to the seat map when they press it.
 */
export function InlineVip({ movieId, date, session }: Props) {
  const reveal = useRevealOnMount()
  const navigate = useNavigate()
  const going = useRef(false)
  const [problem, setProblem] = useState<string>()
  const go = () => {
    if (going.current) return
    if (!movieId || !env.cinemaId || !session.sessionId || !date) {
      setProblem('This showtime is missing some details. Please pick it again.')
      return
    }
    going.current = true
    void navigate(toBooking('seats', { sessionId: session.sessionId, movieId, date }))
  }
  return (
    <div ref={reveal} className={styles.panel} aria-label={`VIP showtime at ${formatTime(session.startsAt)}`}>
      <h3 className={styles.title}>
        <Crown size={14} aria-hidden="true" /> VIP Luxury Lounge · {formatTime(session.startsAt)}
      </h3>
      {problem && (
        <p role="alert" className={styles.problem}>
          <TriangleAlert size={15} aria-hidden="true" /> {problem}
        </p>
      )}
      <div className={styles.go}>
        <Button onClick={go}>
          GO TO SEAT SELECTION <ArrowRight size={16} aria-hidden="true" />
        </Button>
      </div>
    </div>
  )
}

/**
 * The ticket category of the showtime chosen on a movie card. Categories come live from the booking service, free seats per category are
 * counted from the live seat plan (only seats whose state is "available"), and the booking page is reached only with a verified category.
 * Counts are advisory: the seat page and the booking service still decide the final availability.
 */
export function InlineCategory({ movieId, date, session }: Props) {
  const reveal = useRevealOnMount()
  const navigate = useNavigate()
  const [chosen, setChosen] = useState<Category | null>(null)
  const [checking, setChecking] = useState(false)
  const [problem, setProblem] = useState<string>()
  const going = useRef(false)

  const categories = useQuery({ ...categoriesQuery(session.sessionId), retry: false })
  const offered = offeredCategories(categories.data)
  const keys = (['general', 'family'] as const).filter((key) => offered?.[key] !== undefined)
  const plan = useQuery({ ...seatPlanCountsQuery(session.sessionId), enabled: env.seatPlanApi })
  const counts = plan.data ? categoryAvailability(plan.data) : undefined

  // The only category on offer needs no choosing.
  const category = chosen && keys.includes(chosen) ? chosen : keys.length === 1 ? (keys[0] ?? null) : null
  const verifiable = !env.seatPlanApi || counts !== undefined
  const free = category && counts ? counts[category] : undefined
  const soldOut = free === 0

  const go = async () => {
    if (!category || going.current || checking) return
    setProblem(undefined)
    if (!movieId || !env.cinemaId || !session.sessionId || !date) {
      setProblem('This showtime is missing some details. Please pick it again.')
      return
    }
    setChecking(true)
    // Counts shown earlier may be stale: read them again, and stop if this category has filled up in the meantime.
    if (env.seatPlanApi) {
      const fresh = await plan.refetch()
      if (!fresh.data) {
        setChecking(false)
        setProblem('We could not confirm the available seats. Please try again.')
        return
      }
      if (categoryAvailability(fresh.data)[category] === 0) {
        setChecking(false)
        setProblem('Sorry, there are no seats left in this category for this showtime. Please choose another category or showtime.')
        return
      }
    }
    going.current = true
    void navigate(toBooking('seats', { sessionId: session.sessionId, movieId, date }, { cat: category }))
  }

  if (categories.isPending) {
    return (
      <div className={styles.panel} role="status" aria-busy="true" aria-label="Checking the ticket categories">
        <Skeleton height="1rem" width="9rem" />
        <div className={styles.skeletons}>
          <Skeleton height="4rem" radius="var(--radius-md)" />
          <Skeleton height="4rem" radius="var(--radius-md)" />
        </div>
      </div>
    )
  }
  if (categories.isError || keys.length === 0) {
    return (
      <div className={styles.panel}>
        <p role="alert" className={styles.problem}>
          <TriangleAlert size={15} aria-hidden="true" /> {categories.isError ? toApiError(categories.error).message : 'No ticket category is available for this showtime.'}
        </p>
        <Button variant="secondary" onClick={() => void categories.refetch()}>
          Try again
        </Button>
      </div>
    )
  }

  return (
    <div ref={reveal} className={styles.panel} aria-label={`Ticket category for the ${formatTime(session.startsAt)} show`}>
      <h3 className={styles.title}>Select Category</h3>
      <div className={picker.categories} role="radiogroup" aria-label="Please select your category">
        {keys.map((key) => {
          const count = counts?.[key]
          const blocked = env.seatPlanApi && (count === undefined || count === 0)
          return (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={category === key}
              disabled={blocked}
              className={cx(picker.category, category === key && picker.active, styles.option)}
              onClick={() => {
                setChosen(key)
                setProblem(undefined)
              }}
            >
              <span className={picker.icon} aria-hidden="true">
                {key === 'family' ? <Users size={18} /> : <UserRound size={18} />}
              </span>
              <span className={picker.label}>
                <strong>{offered?.[key] ?? (key === 'family' ? 'Family' : 'General')}</strong>
                <small>
                  {!env.seatPlanApi ? (
                    'Seats are shown on the next page'
                  ) : plan.isPending ? (
                    <Skeleton height="0.75rem" width="6rem" />
                  ) : count === undefined ? (
                    'Availability unavailable'
                  ) : count === 0 ? (
                    'Sold out'
                  ) : (
                    `${count} seat${count === 1 ? '' : 's'} available`
                  )}
                </small>
              </span>
              <span className={picker.check} aria-hidden="true">
                <Check size={14} />
              </span>
            </button>
          )
        })}
      </div>
      {env.seatPlanApi && plan.isError && (
        <p role="alert" className={styles.problem}>
          <TriangleAlert size={15} aria-hidden="true" /> We could not load the available seats.{' '}
          <button type="button" className={styles.retry} onClick={() => void plan.refetch()}>
            Retry
          </button>
        </p>
      )}
      {keys.includes('family') && (
        <p className={picker.note}>
          <strong>Please Note:</strong> {familySeatingNote}
        </p>
      )}
      {problem && (
        <p role="alert" className={styles.problem}>
          <TriangleAlert size={15} aria-hidden="true" /> {problem}
        </p>
      )}
      <div className={styles.go}>
        <Button onClick={() => void go()} disabled={!category || soldOut || !verifiable} loading={checking}>
          GO TO SEAT SELECTION <ArrowRight size={16} aria-hidden="true" />
        </Button>
        {!category && <span className={styles.hint}>Choose a category to continue.</span>}
      </div>
    </div>
  )
}
