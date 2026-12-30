import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { categoriesQuery } from '@/api/queries'
import { toMovie } from '@/config/routes'
import { isFree } from './pricing'
import { MissingBooking } from './BookingFrame'
import { cancelOnExit, useBookingFlow } from './orchestration/useBookingFlow'
import { FAMILY_AREA_CODE, reconcileSelection } from './seatLayout/selection'
import { useSeatLayout, type SeatLayoutState } from './seatLayout/load'
import { seatLayoutSource } from './seatLayout/source'
import { SeatsView } from './SeatsView'
import { useBookingContext } from './useBookingContext'
import { useSeatHandoff } from './useSeatHandoff'
import { maxSeats } from '@/config/booking'

export default function SeatSelectionPage() {
  const { context, carried, isPending, params, setParams } = useBookingContext()
  const flow = useBookingFlow()
  const sessionId = context?.sessionId ?? ''
  const categoryParam = params.get('cat') === 'family' ? 'family' : 'general'
  const categories = useQuery({ ...categoriesQuery(sessionId), enabled: sessionId !== '' && seatLayoutSource !== null, retry: false })
  // The area category is never guessed: it must be one the service offers for this session.
  const categoryId = categories.data?.find((item) => (item.id === FAMILY_AREA_CODE) === (categoryParam === 'family'))?.id
  const live = useSeatLayout(
    context && categoryId
      ? {
          sessionId,
          categoryId,
          quantity: maxSeats,
          movieId: context.movieId,
          showDate: context.date,
          experience: context.experience,
          categoryName: categories.data?.find((item) => item.id === categoryId)?.name,
        }
      : null,
    seatLayoutSource,
  )
  const layout: SeatLayoutState =
    seatLayoutSource && categories.isPending && sessionId !== ''
      ? { status: 'loading' }
      : seatLayoutSource && !categoryId
        ? { status: 'error', kind: 'api', message: 'This ticket category is not offered for this show.', retry: () => void categories.refetch() }
        : live

  // Choosing seats holds nothing. The hold starts only when the visitor presses Continue (see useSeatHandoff). A seat order held by
  // React (none is, in this flow) would be released when the visitor leaves.
  useEffect(() => {
    const onHide = () => {
      const id = flow.pendingCancelId()
      if (id) cancelOnExit(id)
    }
    window.addEventListener('pagehide', onHide)
    return () => {
      window.removeEventListener('pagehide', onHide)
      void flow.abandon()
    }
  }, [flow])
  const requested = params.get('seats')?.split(',').filter(Boolean) ?? []
  // Seats from an old link are kept only while they still exist and are free.
  const filter = context?.isVip ? 'vip' : categoryParam
  const reconciled = layout.status === 'ready' ? reconcileSelection(layout.layout, requested, filter) : null
  const handoff = useSeatHandoff({ context, carried, seats: reconciled ? reconciled.kept : requested, filter })
  if (!context) return <MissingBooking isPending={isPending} />

  // BLOCKED: the live service returns a seat layout only by creating a temporary Vista order, which is never
  // done against production. Until a read-only seat plan exists, the screen shows its unavailable state.
  const plan = null
  const quantity = maxSeats
  const category = categoryParam
  const selected = reconciled ? reconciled.kept : plan ? requested.filter((seat) => isFree(plan, seat)) : requested

  return (
    <SeatsView
      context={context}
      plan={plan} // Production needs the Vista seat plan endpoint. Availability is never guessed.
      layout={layout}
      quantity={quantity}
      selected={selected}
      dropped={reconciled ? reconciled.dropped : requested.length - selected.length}
      category={category}
      onSelect={(seats) =>
        setParams(
          (current) => {
            current.set('seats', seats.join(','))
            return current
          },
          { replace: true },
        )
      }
      back={`${toMovie(context.movieId)}?${new URLSearchParams({ date: context.date, session: context.sessionId, cat: params.get('cat') ?? 'general' })}`}
      onContinue={handoff.enabled ? handoff.start : undefined}
      busy={handoff.busy}
      continueError={handoff.error}
      held={handoff.held ? { continueTo: handoff.continueTo, onStartOver: handoff.startOver } : undefined}
      next={handoff.continueTo}
    />
  )
}
