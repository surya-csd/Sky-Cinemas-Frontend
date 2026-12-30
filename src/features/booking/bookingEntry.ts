import type { Showtime } from '@/api/types'
import { toBookTickets, toBooking, type SessionRef } from '@/config/routes'
import { classifyShowtime } from '@/lib/sessions'

/**
 * Where choosing this showtime leads. A VIP showtime has no category to pick, so it goes straight to the seat map;
 * everything else (Late Night included) goes through the movie page's date, showtime and category choice first.
 * Shared by the Showtimes page, Quick Booking and the movie page so they cannot drift apart.
 */
export const bookingEntryHref = (session: Showtime, ref: SessionRef) =>
  classifyShowtime(session).vip ? toBooking('seats', ref) : toBookTickets(ref.movieId, { date: ref.date, sessionId: ref.sessionId })

/** True when the session id is still among the live sessions (so a stale link is caught before navigating). */
export const stillOffered = (sessions: Showtime[], sessionId: string) => sessions.some((session) => session.sessionId === sessionId)
