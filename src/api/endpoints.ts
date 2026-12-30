// The live ASMX operations this frontend calls. All are read-only. Features never write URLs.
// Verified against production on 2026-12-21; see docs/LIVE_API_ENDPOINT_MAPPING.md.
export const operations = {
  /** cinemaid → the dates that currently have sessions. */
  showDates: 'GetMoviesShowDates',
  /** cinemaId + bizDate (yyyyMMddHHmmss) → movies with their sessions and seat counts for that day. */
  showtimesByDate: 'GetMovieShowtimeByDate',
  /** cinemaid + bizdate + moviename (the film TITLE) → that film's sessions with their price group (used to tell VIP from Standard). */
  sessionsByFilm: 'GetSessionListShowTimes',
  /** Type ("cs") + MovieName + CinemaId → coming-soon films with full details. */
  moviesByType: 'GetMovieList_ByType',
  /** cinemaid + sessionId → ticket categories offered for a session. */
  categories: 'GetCategory',
  /** cinemaid + sessionid → Vista seat plan JSON (GET /seat-plan). Read-only: no order is opened. NOT DEPLOYED yet: see docs/SEAT_PLAN_READONLY_ENDPOINT.md. */
  seatPlan: 'GetSeatPlan',
  /** cinemaid + sessionid → ticket prices per area category (GET /tickets?salesChannelFilter=WWW). Read-only. NOT DEPLOYED yet. */
  ticketPrices: 'GetTicketPrices',
} as const

/**
 * ASMX operations WITH side effects on Vista. They are never called unless the matching flag in config/env.ts is on, and the
 * flags stay off until a live run is approved. Verified from the local service source (DataServiceJson.asmx.cs):
 * - GetSeatLayoutNew(cinemaid, sessionid, categoryID, selectedQty): posts Vista /order/tickets, reads the seat data, then posts
 *   /order/cancel itself before answering, so no order is left behind. It answers with each area's ticket price.
 * - BookSeat(cinemaId, sessionId, categoryId, seatQty, seats, threeClass, userId, deviceInfo): creates an order, sets the seats
 *   (/order/tickets then /order/seats) and writes a booking row. It leaves a held order that must be cancelled or paid.
 * - CancelOrder(BookingInfoID): looks up the stored UserSessionID and posts /order/cancel.
 */
export const sideEffectOperations = {
  seatLayout: 'GetSeatLayoutNew',
  holdSeats: 'BookSeat',
  cancelOrder: 'CancelOrder',
} as const
