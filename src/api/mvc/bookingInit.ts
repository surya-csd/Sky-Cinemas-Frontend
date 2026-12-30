import type { Showtime } from '@/api/types'
import { env } from '@/config/env'
import { isVipSession } from '@/lib/sessions'
import { handoffToMvc } from './handoff'
import { movieInfoBookingRoute } from './endpoints'
import { mvcRoutes } from './endpoints'

/**
 * Starting a booking on the legacy site.
 *
 * Verified from the local legacy source (not by submitting anything to production):
 * - The visitor's choices are POSTed (form-encoded) from the film's Date/Time/Quantity page to
 *   /movie-information/date-time-quantity/m/{movieId}/{tab}.
 * - The server only checks that cinema, session and quantity are non-empty, then writes ONE cookie, `ckBookingInfo`
 *   (encrypted with a server-side passphrase, expires in 20 minutes, not HttpOnly). It does not call Vista, hold seats or write
 *   to the database. React therefore cannot forge the cookie: it must come from this POST.
 * - It answers 301 -> /book-now/select-category, or for experience "VIP" 301 -> /book-now/select-category/seat-selection
 *   (the category is taken from the server's VIPCategory setting). Missing fields answer 301 -> /.
 * - A null experience would crash the server (it calls .ToUpper()), so experience is required here.
 */
export interface BookingSelection {
  /** Vista cinema code, the legacy `defaultcinemacode`. */
  cinemaId: string
  /** Vista session id: legacy `Session_strID`, the same id the ASMX showtime calls return. */
  sessionId: string
  /** Legacy `SessionAttributes`: "STANDARD" was observed live; "VIP" is what the server compares against. */
  experience: string | null
  /** yyyy-MM-dd, as the legacy page sends it. */
  showDate: string
  movieId: string
  quantity: number
}

export const maxTicketQuantity = 10

/**
 * The exact experience text the legacy entry handler compares: it takes the VIP branch only for `strBookingExperience.ToUpper() == "VIP"`
 * and treats everything else as Standard. The React session layer also accepts "VIIP" (and any experience starting "VIP") as a VIP
 * session because the legacy session list (SkycinemasBAL) tolerates a "VIIP" session attribute; that is a display classification and
 * is never sent. So: VIP sessions post exactly "VIP", Standard sessions exactly "STANDARD", and anything unknown or contradictory is
 * null, which the selection check refuses.
 */
export function toLegacyExperience(input: { experience: string | null | undefined; isVip: boolean }): 'VIP' | 'STANDARD' | null {
  const standard = (input.experience ?? '').trim().toUpperCase() === 'STANDARD'
  if (input.isVip) return standard ? null : 'VIP'
  return standard ? 'STANDARD' : null
}

export type BookingProblem = 'cinema' | 'session' | 'experience' | 'date' | 'movie' | 'quantity'

/** Only an explicit classification is accepted. Unknown or missing values are never turned into Standard or VIP. */
export const isClassifiedExperience = (experience: string | null | undefined): experience is string =>
  ['STANDARD', 'VIP'].includes((experience ?? '').trim().toUpperCase())

/** Everything that must be right before the legacy entry form may be posted. Empty means valid. */
export function validateBookingSelection(selection: Partial<BookingSelection>): BookingProblem[] {
  const problems: BookingProblem[] = []
  if (!selection.cinemaId?.trim()) problems.push('cinema')
  if (!selection.sessionId?.trim()) problems.push('session')
  if (!isClassifiedExperience(selection.experience)) problems.push('experience')
  if (!selection.showDate || !/^\d{4}-\d{2}-\d{2}$/.test(selection.showDate)) problems.push('date')
  if (!selection.movieId?.trim()) problems.push('movie')
  const qty = selection.quantity
  if (!Number.isInteger(qty) || (qty as number) < 1 || (qty as number) > maxTicketQuantity) problems.push('quantity')
  return problems
}

/** The legacy form fields for a valid selection. Throws on an invalid one, so nothing half-filled is ever posted. */
export function toBookingInitFields(selection: BookingSelection): Record<string, string> {
  const problems = validateBookingSelection(selection)
  if (problems.length > 0) throw new RangeError(`Invalid booking selection: ${problems.join(', ')}`)
  return {
    strBookingCinema: selection.cinemaId.trim(),
    strBookingExperience: (selection.experience as string).trim().toUpperCase(),
    strBookingSession: selection.sessionId.trim(),
    strBookingShowDate: selection.showDate,
    strBookingShowTime: '',
    strBookingMovie: selection.movieId.trim(),
    strBookingQty: String(selection.quantity),
  }
}

/** Where the legacy server sends the visitor after accepting the form. */
export const expectedInitPath = (experience: string) =>
  experience.trim().toUpperCase() === 'VIP' ? mvcRoutes.seatSelection : mvcRoutes.selectCategory

export type InitOutcome = 'accepted' | 'missing_fields' | 'session_failed' | 'error'

/** Reads where the legacy server ended up after the entry POST. */
export function classifyInitPath(finalPath: string, experience: string): InitOutcome {
  const path = finalPath.replace(/\/$/, '') || '/'
  if (path === expectedInitPath(experience)) return 'accepted'
  if (path === '/') return 'missing_fields'
  if (path.startsWith('/error/sessionfail')) return 'session_failed'
  return 'error'
}

/**
 * Navigates the browser to the legacy site by posting the entry form, so the server sets its own booking cookie and
 * renders the next page. Only call this from a visitor's explicit "Book" action, and only once the same-origin
 * deployment in docs/MVC_INTEGRATION_STATUS.md is in place. It is not wired into any screen yet.
 */
export function startBooking(selection: BookingSelection) {
  const fields = toBookingInitFields(selection)
  handoffToMvc(movieInfoBookingRoute(selection.movieId), 'bookingInit', fields)
}

/** The cinema the legacy site is configured for; the same value the ASMX calls use. */
export const defaultCinemaId = env.cinemaId

/** Maps what Quick Booking holds to the legacy selection. Nothing is filled in on the visitor's behalf. */
export function toLegacySelection(input: { session: Showtime | undefined; movieId: string; date: string; quantity: string }): Partial<BookingSelection> {
  return {
    cinemaId: defaultCinemaId,
    sessionId: input.session?.sessionId,
    experience: input.session ? toLegacyExperience({ experience: input.session.experience, isVip: isVipSession(input.session) }) : null,
    showDate: input.date,
    movieId: input.movieId,
    quantity: /^\d+$/.test(input.quantity) ? Number(input.quantity) : Number.NaN,
  }
}

export type StartResult = 'disabled' | 'invalid' | 'started' | 'already_started'

let starting = false

/** Lets the handoff run again, for example when the browser returns to the page from the legacy site (back button). */
export const resetBookingStart = () => {
  starting = false
}
if (typeof window !== 'undefined') window.addEventListener('pageshow', resetBookingStart)

/**
 * The one entry used by the UI. Does nothing unless the integration flag is on, refuses an invalid selection, and blocks a
 * second submission while the first navigation is in progress.
 */
export function startBookingGuarded(selection: Partial<BookingSelection>, enabled: boolean = env.mvcBookingHandoff): StartResult {
  if (!enabled) return 'disabled'
  if (starting) return 'already_started'
  if (validateBookingSelection(selection).length > 0) return 'invalid'
  starting = true
  try {
    startBooking(selection as BookingSelection)
  } catch (error) {
    starting = false
    throw error
  }
  return 'started'
}
