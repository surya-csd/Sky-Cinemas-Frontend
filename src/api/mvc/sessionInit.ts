import { ApiError } from '../errors'
import { toBookingInitFields, validateBookingSelection, type BookingSelection } from './bookingInit'
import { movieInfoBookingRoute, mvcRoutes } from './endpoints'
import { submitMvcForm, type MvcResult } from './mvcClient'

/**
 * Starting the legacy booking session from React, so the seat-confirm POST has the cookie it needs.
 * Full write-up: docs/END_TO_END_BOOKING_INTEGRATION_PLAN.md, section 9.
 *
 * Everything below was verified from the local legacy source (Movie-InformationController.Date_Time_Quantity POST,
 * BookNowController.Select_Category POST, Common.CreateCkBookingInfo / EncryptString). Nothing was submitted to production.
 *
 * Where this runs. Only inside the Continue click on the React summary page, after a fresh read-only seat-plan and ticket-category
 * check, and only when VITE_MVC_BOOKING_HANDOFF is exactly "true". The seat-confirm POST (the first request that holds seats) happens
 * only after this function has returned successfully; if it throws, nothing further is sent.
 *
 * Sequence:
 *  0. Remove any older ckBookingInfo cookie (see "Freshness" and "Multi-tab side effect").
 *  1. POST /movie-information/date-time-quantity/m/{movieId}/  (strBookingCinema, strBookingExperience, strBookingSession,
 *     strBookingShowDate, strBookingShowTime, strBookingMovie, strBookingQty). The handler only checks that cinema, session and
 *     quantity are non-empty and writes the ckBookingInfo cookie. It does not call Vista, hold seats or write to the database.
 *     strBookingShowTime is NOT read by the handler (it is not copied into the cookie) and the page's own JavaScript never fills it
 *     on this form, so the legacy page posts it empty: empty is the correct value. strBookingExperience must be exactly "STANDARD" or
 *     "VIP" (the handler tests ToUpper() == "VIP"; see toLegacyExperience in bookingInit.ts).
 *     Standard answers 301 -> /book-now/select-category.
 *  2. Standard only: POST /book-now/select-category with strEdit=2, strBookingCategory (the category id) and strDisplayCategory (its
 *     name). It rewrites the cookie with the category and answers 301 -> /book-now/select-category/seat-selection.
 *  VIP skips step 2: the entry handler fills in the category from the server's own VIPCategory setting and answers
 *     301 -> /book-now/select-category/seat-selection directly. If VIPCategory is not configured it answers 301 -> /error/sessionfail.
 *
 * Manual redirects. Both POSTs use fetch with redirect: 'manual'. The browser still stores the Set-Cookie header of a redirect
 * answer, but never follows it, so it never GETs /book-now/select-category/seat-selection, a page that makes the booking server open
 * and cancel a temporary Vista order. The price of this: for a manual redirect the browser hides the status and the target, so a
 * redirect to /error/sessionfail looks exactly like a good one. The cookie checks below are therefore the only evidence of success.
 * An HTTP 4xx/5xx, a followed redirect that lands on /error/sessionfail, a network error or a timeout is reported as an explicit failure.
 *
 * Freshness. ckBookingInfo is not HttpOnly, so React can read its value but never its meaning: it is the 3DES (ECB, key from a
 * server-side passphrase) encryption of the booking fields, in Base64 (Common.EncryptString). React cannot decrypt it, so it cannot
 * prove the cookie holds THIS session id or quantity. What it can prove, and does:
 *  - Before the entry POST an older ckBookingInfo is removed (host-only cookie, path /, so script can remove it). If it cannot be
 *    removed, or more than one exists, nothing is sent (error code stale_session).
 *  - After the entry POST exactly one cookie must exist, in a valid format (Base64, whole 8-byte 3DES blocks, at least 24 bytes).
 *    With no older cookie left, it can only have been written by this POST.
 *  - After the category POST the value must be valid and DIFFERENT from the entry cookie. The entry cookie carries category "0", the
 *    category handler refuses "0" and rewrites the cookie, and ECB encryption is deterministic, so a handled category POST always
 *    changes the value. A rejected one (for example a redirect to /error/sessionfail) leaves it unchanged.
 *  Not proven: that the encrypted contents equal the selection that was sent. Only the server can know that.
 *
 * Multi-tab side effect. The cookie is shared by every tab on the site, so removing the old one ends a booking the visitor has open
 * in another SKY Cinemas tab (the legacy site fails that tab's next step with a session error). The new booking replaces it. This is
 * accepted on purpose, because keeping the old cookie would make "a cookie exists" prove nothing. It is shown to the visitor only as
 * the stale_session message when removal fails.
 *
 * Still unverified, live only (settled by T1 with the server owner): that a real browser stores the Set-Cookie of a manual-redirect
 * answer and lets script remove the old cookie; that the deployed handlers equal the repository source (including strBookingShowTime
 * being ignored); that VIPCategory is configured on the live server; the live SessionAttributes text for VIP sessions.
 */
export interface MvcInitInput {
  selection: BookingSelection
  /** The Standard ticket category. Not used for VIP. */
  category: { id: string; name: string } | null
}

export interface MvcInitOptions {
  signal?: AbortSignal
  fetcher?: typeof fetch
  /** Injected in tests. Defaults to document.cookie. */
  readCookies?: () => string
  /** Injected in tests. Defaults to expiring the cookie through document.cookie. */
  clearBookingCookie?: () => void
}

export const bookingCookieName = 'ckBookingInfo'

/** Every ckBookingInfo value in a cookie string, raw. More than one means cookies of different paths are competing. */
export const bookingCookieValues = (cookies: string): string[] =>
  cookies
    .split(';')
    .map((part) => part.trim())
    .filter((part) => part.startsWith(`${bookingCookieName}=`))
    .map((part) => part.slice(bookingCookieName.length + 1))

export const hasBookingCookie = (cookies: string) => bookingCookieValues(cookies).some((value) => value !== '')

/** The shape the server writes: Base64 of 3DES-encrypted text, so whole 8-byte blocks. The browser may percent-encode + / =. */
export function isBookingCookieFormat(value: string): boolean {
  let text: string
  try {
    text = decodeURIComponent(value)
  } catch {
    return false
  }
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(text) || text.length % 4 !== 0) return false
  const bytes = (text.length / 4) * 3 - (text.endsWith('==') ? 2 : text.endsWith('=') ? 1 : 0)
  return bytes >= 24 && bytes % 8 === 0
}

const clearDocumentCookie = () => {
  if (typeof document !== 'undefined') document.cookie = `${bookingCookieName}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`
}

const failed = (message: string, code: string) => new ApiError(message, null, code)

/** A redirect answer is the only good answer: it is what the legacy handler sends after writing the cookie. */
const wasRedirect = (result: MvcResult) => result.opaqueRedirect === true || [301, 302, 303].includes(result.status)

export async function initMvcBookingSession(input: MvcInitInput, options: MvcInitOptions = {}): Promise<{ steps: ('entry' | 'category')[] }> {
  const { selection, category } = input
  if (validateBookingSelection(selection).length > 0) {
    throw failed('Your booking details are incomplete. Please choose your showtime again.', 'invalid_selection')
  }
  const vip = (selection.experience ?? '').trim().toUpperCase() === 'VIP'
  if (!vip && (!category?.id.trim() || !category.name.trim())) {
    throw failed('The ticket category is not known. Please choose your showtime again.', 'invalid_category')
  }
  const readCookies = options.readCookies ?? (() => (typeof document === 'undefined' ? '' : document.cookie))
  const common = { signal: options.signal, fetcher: options.fetcher, redirect: 'manual' as const }
  const steps: ('entry' | 'category')[] = []

  // An older booking cookie would make "a cookie exists" prove nothing, so it goes first. Unremovable or ambiguous: stop.
  if (bookingCookieValues(readCookies()).length > 0) (options.clearBookingCookie ?? clearDocumentCookie)()
  if (bookingCookieValues(readCookies()).length > 0) {
    throw failed('An earlier booking session could not be cleared. Please close other SKY Cinemas tabs and try again.', 'stale_session')
  }

  /** The one cookie value now present, in the right format, or a failure. */
  const newCookie = (result: MvcResult): string => {
    const values = bookingCookieValues(readCookies())
    const value = values[0]
    if (!wasRedirect(result) || values.length !== 1 || !value || !isBookingCookieFormat(value)) {
      throw failed('Your booking session could not be started. Please choose your showtime again.', 'session_init')
    }
    return value
  }

  const entryCookie = newCookie(await submitMvcForm(movieInfoBookingRoute(selection.movieId), 'bookingInit', toBookingInitFields(selection), common))
  steps.push('entry')
  if (vip) return { steps }

  const categoryCookie = newCookie(
    await submitMvcForm(mvcRoutes.selectCategory, 'selectCategory', { strEdit: '2', strBookingCategory: category!.id.trim(), strDisplayCategory: category!.name.trim() }, common),
  )
  if (categoryCookie === entryCookie) {
    throw failed('Your ticket category could not be saved. Please choose your showtime again.', 'session_init')
  }
  steps.push('category')
  return { steps }
}
