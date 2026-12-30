import { useQuery, useQueryClient } from '@tanstack/react-query'
import { categoriesQuery } from '@/api/queries'
import { fetchSeatPlanLayout } from '@/api/seatPlanWs'
import { maxSeats } from '@/config/booking'
import { env } from '@/config/env'
import { toBooking } from '@/config/routes'
import { priceOrder } from './pricing'
import { MissingBooking } from './BookingFrame'
import { resolveCategoryId } from './freshValidation'
import { priceLayoutOrder, reconcileSelection } from './seatLayout/selection'
import { SummaryView } from './SummaryView'
import { useBookingContext } from './useBookingContext'
import { useSeatHandoff } from './useSeatHandoff'

/**
 * The older "Summary" screen. The seat page now holds the summary and runs the same seat hold (see `useSeatHandoff`), so nothing in the
 * booking journey links here any more; the route stays so saved links keep working.
 */
export default function SummaryPage() {
  const { context, carried, isPending, params } = useBookingContext()
  const queryClient = useQueryClient()
  const sessionId = context?.sessionId ?? ''
  const seats = params.get('seats')?.split(',').filter(Boolean) ?? []
  const category = params.get('cat') === 'family' ? 'family' : 'general'
  const filter = context?.isVip ? 'vip' : category
  const planKey = ['summary-seat-plan', env.cinemaId, sessionId]
  // The seat prices come from the server's own ticket prices for this session (read-only), and the chosen seats are checked
  // against the live seat plan again, so a seat taken in the meantime is caught before payment.
  const plan = useQuery({
    queryKey: planKey,
    queryFn: ({ signal }) => fetchSeatPlanLayout({ cinemaId: env.cinemaId, sessionId }, signal),
    enabled: env.seatPlanApi && sessionId !== '' && seats.length > 0,
    retry: false,
    staleTime: 0,
  })
  // The ticket category the booking server knows for this show (never guessed): Family is area category 0000000001.
  const categories = useQuery({ ...categoriesQuery(sessionId), enabled: env.mvcBookingHandoff && sessionId !== '', retry: false })
  const seatHandoff = useSeatHandoff({ context, carried, seats, filter, onFreshLayout: (fresh) => queryClient.setQueryData(planKey, fresh) })
  if (!context) return <MissingBooking isPending={isPending} />

  const layout = plan.data
  const gone = layout ? reconcileSelection(layout, seats, filter).droppedKeys : []
  const order = layout ? priceLayoutOrder(layout, seats) : priceOrder(null, seats)
  const categoryId = resolveCategoryId(categories.data, category === 'family')
  const canHandOff = Boolean(layout) && order.status === 'priced' && gone.length === 0 && (Boolean(categoryId) || context.isVip) && seats.length >= 1 && seats.length <= maxSeats
  return (
    <SummaryView
      context={context}
      seats={seats}
      price={order.status === 'priced' ? { seats: order.seatsTotal, fee: null } : null}
      lines={order.status === 'priced' && layout ? order.lines : []}
      pricing={!env.seatPlanApi || seats.length === 0 ? 'off' : plan.isPending ? 'loading' : plan.isError ? 'error' : 'ready'}
      unavailableSeats={gone}
      category={category}
      handoff={
        seatHandoff.enabled
          ? {
              ready: canHandOff,
              busy: seatHandoff.busy,
              error: seatHandoff.error,
              onContinue: seatHandoff.start,
              held: seatHandoff.held ? { continueTo: seatHandoff.continueTo, onStartOver: seatHandoff.startOver } : undefined,
            }
          : undefined
      }
      back={toBooking('seats', context, carried)}
      next={toBooking('payment', context, carried)}
    />
  )
}
