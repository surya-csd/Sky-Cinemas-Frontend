import { ApiError } from './errors'
import { wsCall } from './client'
import { sideEffectOperations } from './endpoints'
import { field } from './wsParsers'

/** What BookSeat returns (BlockSeatResponse in Cinemas.cs). Amounts are strings in currency units, as the service sends them. */
export interface SeatHold {
  /** Row in the booking table. CancelOrder takes this. */
  bookingInfoId: string
  /** Vista order id. Kept only so the same order can be recognised; the service looks it up itself on cancel. */
  userSessionId: string
  seatList: string
  ticketDescription: string | null
  ticketQuantity: string | null
  singleTicketAmount: string | null
  totalTicketPrice: string | null
  totalPrice: string | null
}

export interface HoldSeatsInput {
  cinemaId: string
  sessionId: string
  categoryId: string
  quantity: number
  /** "#areaCode|areaNumber|rowIndex|colIndex|seatId#..." exactly as the layout response supplied each PassingValue. */
  seats: string
  /** The service requires these; the caller supplies them, nothing is defaulted here. */
  threeClass: string
  userId: string
  deviceInfo: string
}

function statusOf(root: Element) {
  const status = Array.from(root.children).find((node) => node.localName === 'status')
  return { ok: status ? field(status, 'StatusID') === '1' : false, description: status ? field(status, 'StatusDescription') : null }
}

/** BookSeat answer → hold. A status of 0 becomes an error carrying the service's own words. */
export function parseSeatHold(root: Element): SeatHold {
  const status = statusOf(root)
  const bookingInfoId = field(root, 'BookingInfoId')
  const userSessionId = field(root, 'UserSessionID')
  if (!status.ok || !bookingInfoId || !userSessionId) {
    throw new ApiError(status.description || 'The seats could not be held.', null, 'hold_failed')
  }
  return {
    bookingInfoId,
    userSessionId,
    seatList: field(root, 'SeatList') ?? '',
    ticketDescription: field(root, 'strTicketDesc'),
    ticketQuantity: field(root, 'strTicketqty'),
    singleTicketAmount: field(root, 'SingleTicketAmount'),
    totalTicketPrice: field(root, 'TotalTicketPrice'),
    totalPrice: field(root, 'TotalPrice'),
  }
}

/** SIDE EFFECT: creates a real Vista order and a booking row. Only call from an approved, explicit visitor action. */
export async function holdSeats(input: HoldSeatsInput, signal?: AbortSignal): Promise<SeatHold> {
  const root = await wsCall(
    sideEffectOperations.holdSeats,
    {
      cinemaId: input.cinemaId,
      sessionId: input.sessionId,
      categoryId: input.categoryId,
      seatQty: String(input.quantity),
      seats: input.seats,
      threeClass: input.threeClass,
      userId: input.userId,
      deviceInfo: input.deviceInfo,
    },
    signal,
  )
  return parseSeatHold(root)
}

/** SIDE EFFECT: cancels the Vista order behind a booking row. Safe to repeat; true when the service confirms. */
export async function cancelOrder(bookingInfoId: string, signal?: AbortSignal): Promise<boolean> {
  const root = await wsCall(sideEffectOperations.cancelOrder, { BookingInfoID: bookingInfoId }, signal)
  // CancelOrder returns a bare Status element, not a wrapper with a nested status.
  return field(root, 'StatusID') === '1'
}
