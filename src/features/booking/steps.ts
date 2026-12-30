import { formatDay, formatTime } from '@/lib/format'
import type { BookingContext } from './types'

/**
 * The booking journey, the same on every screen: Movie (film, date, time and category, chosen on the movie page), Seats (seat map and
 * summary), Payment (sign-in or guest details, then the payment method) and Confirmation. The three names below are kept for the
 * screens that still pass them; they all show the same four steps.
 */
export const bookingSteps = ['Movie', 'Seats', 'Payment', 'Confirmation'] as const
export const shortSteps = bookingSteps
export const accountSteps = bookingSteps
export const longSteps = bookingSteps

/** Positions in `bookingSteps`. */
export const step = { movie: 0, seats: 1, payment: 2, confirmation: 3 } as const

export const screeningLine = (context: BookingContext) =>
  [formatDay(context.date), formatTime(context.startsAt), context.screen].filter(Boolean).join(' • ')
