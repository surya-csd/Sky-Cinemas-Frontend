import { queryOptions } from '@tanstack/react-query'
import { fetchSeatPlanLayout } from '@/api/seatPlanWs'
import { env } from '@/config/env'

/**
 * The live seat plan of one showtime, read only to count free seats per category. It is a read-only request (no order is opened, nothing is held),
 * and it is shared by the movie page and the Showtimes page so one showtime is never fetched twice.
 */
export const seatPlanCountsQuery = (sessionId: string) =>
  queryOptions({
    queryKey: ['seat-plan-counts', env.cinemaId, sessionId],
    queryFn: ({ signal }) => fetchSeatPlanLayout({ cinemaId: env.cinemaId, sessionId }, signal),
    staleTime: 30_000,
    retry: false,
  })
