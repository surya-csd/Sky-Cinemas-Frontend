import { useQuery } from '@tanstack/react-query'
import { useParams, useSearchParams } from 'react-router'
import { movieQuery, scheduleQuery } from '@/api/queries'
import { movieFacts } from '@/features/movies/movieFacts'
import { isVipSession } from '@/lib/sessions'
import type { BookingContext } from './types'

/** Rebuilds the chosen screening from the address, so a step survives reload and sharing. */
export function useBookingContext() {
  const { sessionId = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const movieId = params.get('movie') ?? ''
  const date = params.get('date') ?? ''

  const movie = useQuery({ ...movieQuery(movieId), enabled: movieId !== '' })
  const schedule = useQuery({ ...scheduleQuery({ movieId, date }), enabled: movieId !== '' && date !== '' })
  const session = schedule.data?.movies[0]?.sessions.find((item) => item.sessionId === sessionId)

  const context: BookingContext | null =
    movie.data && session
      ? {
          sessionId,
          movieId,
          date,
          title: movie.data.movie.title,
          posterUrl: movie.data.movie.posterUrl,
          rating: movie.data.movie.rating,
          meta: movieFacts(movie.data.movie),
          startsAt: session.startsAt,
          screen: session.screen,
          experience: session.experience,
          isVip: isVipSession(session),
        }
      : null

  const carried = Object.fromEntries(params)
  delete carried.movie
  delete carried.date

  return {
    context,
    params,
    setParams,
    /** Parameters to carry to the next step. */
    carried,
    isPending: movieId !== '' && date !== '' && (movie.isPending || schedule.isPending),
  }
}
