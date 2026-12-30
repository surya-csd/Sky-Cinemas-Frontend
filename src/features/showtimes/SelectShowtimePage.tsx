import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useParams, useSearchParams } from 'react-router'
import { toApiError } from '@/api/errors'
import { fetchSeatPlanLayout } from '@/api/seatPlanWs'
import { env } from '@/config/env'
import { categoryAvailability } from '@/features/booking/seatLayout/selection'
import { categoriesQuery, movieQuery, scheduleQuery } from '@/api/queries'
import { NotFoundPage } from '@/app/errorPages'
import { QueryState, Spinner } from '@/components/ui'
import { toBooking, toMovie } from '@/config/routes'
import { BookingFrame } from '@/features/booking/BookingFrame'
import { bookingSteps, step } from '@/features/booking/steps'
import { offeredCategories } from '@/features/booking/offeredCategories'
import { SelectShowtimeView } from './SelectShowtimeView'

export default function SelectShowtimePage() {
  const { movieId = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const detail = useQuery(movieQuery(movieId))
  const schedule = useQuery({
    ...scheduleQuery({ movieId, date: params.get('date') ?? undefined }),
    placeholderData: keepPreviousData,
  })
  const selectedId = params.get('session') ?? ''
  // Ticket categories are read live (GetCategory) once a session is chosen; nothing is assumed beforehand.
  const categories = useQuery({ ...categoriesQuery(selectedId), enabled: selectedId !== '', retry: false })
  // Free seats per category come from the read-only seat plan, once a session is chosen. Never guessed: no plan, no count.
  const plan = useQuery({
    queryKey: ['seat-plan-counts', env.cinemaId, selectedId],
    queryFn: ({ signal }) => fetchSeatPlanLayout({ cinemaId: env.cinemaId, sessionId: selectedId }, signal),
    enabled: env.seatPlanApi && selectedId !== '',
    staleTime: 30_000,
    retry: false,
  })
  const categoryNotice =
    selectedId === ''
      ? undefined
      : categories.isPending
        ? ({ tone: 'info', text: 'Checking the ticket categories for this show…' } as const)
        : categories.isError
          ? ({ tone: 'error', text: toApiError(categories.error).message } as const)
          : undefined
  if (detail.isError && toApiError(detail.error).status === 404) return <NotFoundPage />

  const category = params.get('cat') === 'family' ? 'family' : 'general'
  const selected = schedule.data?.movies[0]?.sessions.find((s) => s.sessionId === params.get('session'))

  return (
    <BookingFrame title="Select Showtime" back={{ to: toMovie(movieId), label: 'Movie' }} steps={bookingSteps} current={step.movie}>
      <QueryState query={detail} loading={<Spinner label="Loading the film" />}>
        {(movie) => (
          <QueryState query={schedule} loading={<Spinner label="Loading showtimes" hint="Checking today's screenings" />}>
            {(data) => (
              <SelectShowtimeView
                detail={movie}
                schedule={data}
                selected={selected}
                category={category}
                offered={offeredCategories(categories.data)}
                availability={plan.data ? categoryAvailability(plan.data) : undefined}
                notice={categoryNotice}
                onFilter={(key, value) =>
                  setParams(
                    (current) => {
                      current.set(key, value)
                      if (key === 'date') current.delete('session')
                      return current
                    },
                    { replace: true },
                  )
                }
                seatsHref={(session) =>
                  toBooking('seats', { sessionId: session.sessionId, movieId, date: data.date ?? '' }, { cat: category })
                }
              />
            )}
          </QueryState>
        )}
      </QueryState>
    </BookingFrame>
  )
}
