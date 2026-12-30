import { ApiError } from '../errors'
import { mvcRoutes } from './endpoints'
import { handoffToMvc } from './handoff'
import { submitMvcForm } from './mvcClient'
import { bookingCookieValues, isBookingCookieFormat } from './sessionInit'

/**
 * Confirming seats on the legacy site. Verified from the local source (BookNowController.Seat_Selection POST, SeatConfirm):
 * - The page posts hddSelectedSeats ("#area|areaNo|row|col|seatId#..."), hddTicketQty and strCancel="0" to
 *   /book-now/select-category/seat-selection.
 * - It needs the ckBookingInfo cookie from the earlier entry POST, and hddTicketQty must equal the quantity stored in that cookie.
 * - The server then holds the seats itself (Vista /order/tickets + /order/seats, anonymous user 0), stores its own cookie and
 *   session, and redirects 301 to /book-now/login. Login, payment and cancellation continue on the MVC site.
 * An order held through the ASMX BookSeat does NOT create that cookie, so it cannot continue into MVC login or payment.
 */
export interface SeatConfirmInput {
  quantity: number
  /** PassingValue of each chosen seat, as the layout response supplied it. */
  passingValues: string[]
}

export function toSeatConfirmFields(input: SeatConfirmInput): Record<string, string> {
  if (!Number.isInteger(input.quantity) || input.quantity < 1) throw new RangeError('Invalid seat quantity')
  if (input.passingValues.length !== input.quantity) throw new RangeError('The number of seats must equal the ticket quantity')
  if (input.passingValues.some((value) => !/^#?[^|#]+\|\d+\|\d+\|\d+\|[^|#]+$/.test(value))) throw new RangeError('A seat value is not in the legacy format')
  return {
    hddSelectedSeats: input.passingValues.map((value) => (value.startsWith('#') ? value : `#${value}`)).join(''),
    hddTicketQty: String(input.quantity),
    strCancel: '0',
  }
}

/** Posts the chosen seats to the MVC site and leaves React. Flag-gated by the caller. */
export function confirmSeatsOnMvc(input: SeatConfirmInput) {
  handoffToMvc(mvcRoutes.seatSelection, 'seatSelection', toSeatConfirmFields(input))
}

/**
 * Holds the seats on the legacy site WITHOUT leaving React: the same POST as above, but with fetch and redirect: 'manual', so the
 * browser stores the cookies of the answer and never follows the 301 (to /book-now/login). React then shows its own sign-in step and
 * continues with the legacy login POST. Source facts (BookNowController.Seat_Selection POST / SeatConfirm):
 *  - success: the server rewrites ckBookingInfo with the new BookingInfoID, stores the Vista user-session id in the ASP.NET session and
 *    answers 301 -> /book-now/login. With a manual redirect that is an opaque redirect.
 *  - SeatsUnavailable or any Vista/SQL error: the server cancels the temporary order, re-renders the seat page (HTTP 200) with
 *    alert('<message>') and does not touch the cookie.
 *  - cookie missing/expired or quantity mismatch: 301 to /error/sessionfail or / with the cookie cleared.
 * Because success and the 301 failures look alike when the target is hidden, success is proved by the cookie: after the POST exactly one
 * ckBookingInfo must exist, in the server's format, and its value must differ from the one before (it carries the new BookingInfoID).
 */
export interface HoldOptions {
  signal?: AbortSignal
  fetcher?: typeof fetch
  readCookies?: () => string
}

const seatsTakenMessage = 'Those seats were just taken by someone else. Please go back and choose different seats.'
const holdFailedMessage = 'The seats could not be held. Please go back and choose your seats again.'

/** The text the legacy seat page puts in its alert('…') when the hold fails, mapped to words for the visitor. */
export function seatHoldFailureMessage(html: string): string {
  const alertText = /alert\('([^']*)'\)/.exec(html)?.[1]?.trim() ?? ''
  if (alertText === 'SeatsUnavailable') return seatsTakenMessage
  return holdFailedMessage
}

export async function holdSeatsOnMvc(input: SeatConfirmInput, options: HoldOptions = {}): Promise<void> {
  const fields = toSeatConfirmFields(input)
  const readCookies = options.readCookies ?? (() => (typeof document === 'undefined' ? '' : document.cookie))
  const before = bookingCookieValues(readCookies())
  if (before.length !== 1 || !before[0] || !isBookingCookieFormat(before[0])) {
    throw new ApiError('Your booking session has expired. Please choose your showtime again.', null, 'session_expired')
  }
  const result = await submitMvcForm(mvcRoutes.seatSelection, 'seatSelection', fields, { signal: options.signal, fetcher: options.fetcher, redirect: 'manual', readBody: true })
  if (!result.opaqueRedirect && ![301, 302, 303].includes(result.status)) {
    throw new ApiError(seatHoldFailureMessage(result.html ?? ''), result.status, 'seats_unavailable')
  }
  const after = bookingCookieValues(readCookies())
  if (after.length !== 1 || !after[0] || !isBookingCookieFormat(after[0]) || after[0] === before[0]) {
    throw new ApiError('Your seats could not be held and your booking session may have expired. Please choose your showtime again.', null, 'hold_unconfirmed')
  }
}
