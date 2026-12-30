import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { categoriesQuery } from '@/api/queries'
import { fetchSeatPlanLayout } from '@/api/seatPlanWs'
import { toLegacyExperience } from '@/api/mvc/bookingInit'
import { maxSeats } from '@/config/booking'
import { env } from '@/config/env'
import { toBooking } from '@/config/routes'
import { useBookingFlow } from './orchestration/useBookingFlow'
import { validateFreshPlan } from './freshValidation'
import type { AreaFilter } from './seatLayout/selection'
import type { SeatLayout } from './seatLayout/types'
import type { BookingContext } from './types'

interface Options {
  context: BookingContext | null
  carried: Record<string, string>
  seats: string[]
  filter: AreaFilter
  /** Called with the fresh seat plan the check just read, so a screen can show what changed. */
  onFreshLayout?: (layout: SeatLayout) => void
}

/**
 * Holds the chosen seats on the booking server, one step at a time, and only when the visitor presses Continue:
 * a fresh read-only look at the seat plan and categories, then the booking cookie, then the seat confirmation. Seat selection itself
 * never holds anything. The server stays the final authority. On success the visitor goes to the sign-in / payment step; on any
 * failure they stay where they are with a message. A second click while a hold is running does nothing.
 */
export function useSeatHandoff({ context, carried, seats, filter, onFreshLayout }: Options) {
  const flow = useBookingFlow()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)
  const [startedOver, setStartedOver] = useState(false)
  const [, refresh] = useState(0)
  const sessionId = context?.sessionId ?? ''
  const quantity = seats.length

  // The browser may restore the page from its back/forward cache after the handoff navigated away: the button must work again.
  // If seats were already handed to the booking server, a second hold would replace the booking cookie, so the page offers
  // "continue" instead. See docs/LOGIN_REGISTRATION_GUEST_FLOW_ANALYSIS.md section 10.
  const held = !startedOver && sessionId !== '' && flow.handedOff(sessionId) !== null
  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return
      if (!flow.handedOff(sessionId)) flow.reset()
      busyRef.current = false
      setBusy(false)
      refresh((n) => n + 1)
    }
    window.addEventListener('pageshow', onPageShow)
    return () => window.removeEventListener('pageshow', onPageShow)
  }, [flow, sessionId])

  const start = async () => {
    if (!context || !env.mvcBookingHandoff || busyRef.current || held) return
    busyRef.current = true
    setBusy(true)
    setError(null)
    const stop = (message: string | null) => {
      setError(message)
      busyRef.current = false
      setBusy(false)
    }
    try {
      const fresh = await validateFreshPlan({
        loadLayout: () => fetchSeatPlanLayout({ cinemaId: env.cinemaId, sessionId }),
        loadCategories: () => queryClient.fetchQuery({ ...categoriesQuery(sessionId), staleTime: 0 }),
        seats,
        quantity,
        filter,
      })
      if (!fresh.ok) {
        if (fresh.reason === 'unavailable') {
          onFreshLayout?.(fresh.layout)
          return stop('Some of the seats you chose were just taken. Please choose different seats.')
        }
        if (fresh.reason === 'quantity') return stop(`Please choose between 1 and ${maxSeats} seats.`)
        if (fresh.reason === 'category') return stop('This ticket category is no longer available for this screening. Please go back and choose again.')
        return stop('We could not check seat availability. Please try again.')
      }
      onFreshLayout?.(fresh.layout)
      const categories = queryClient.getQueryData(categoriesQuery(sessionId).queryKey) as { id: string; name: string }[] | undefined
      const result = await flow.confirmViaMvc(
        { layout: fresh.layout, selected: seats, quantity, category: filter, sessionId, categoryId: fresh.categoryId },
        {
          selection: { cinemaId: env.cinemaId, sessionId, experience: toLegacyExperience(context), showDate: context.date, movieId: context.movieId, quantity },
          category: fresh.categoryId ? { id: fresh.categoryId, name: categories?.find((item) => item.id === fresh.categoryId)?.name ?? '' } : null,
        },
      )
      if (result.status === 'invalid') stop('These seats can no longer be sent. Please choose again.')
      else if (result.status === 'failed') stop(result.message)
      else if (result.status === 'busy') stop('Your seats are already being sent. Please wait.')
      else if (result.status === 'disabled') stop('Booking is not available right now.')
      // 'handed-off': the seats are held. The sign-in step is a React page; the held record keeps this screen from holding twice.
      else void navigate(toBooking('bookingAccount', context, carried))
    } catch {
      stop('We could not reserve your seats. Please try again.')
    }
  }

  return {
    enabled: env.mvcBookingHandoff,
    busy,
    error,
    held,
    start: () => void start(),
    continueTo: context ? toBooking('bookingAccount', context, carried) : '',
    startOver: () => {
      flow.reset()
      setStartedOver(true)
    },
  }
}
