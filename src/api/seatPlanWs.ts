import { env } from '@/config/env'
import { parseSeatLayout } from '@/features/booking/seatLayout/parse'
import { SeatLayoutError, type SeatLayout, type SeatLayoutRequest } from '@/features/booking/seatLayout/types'
import { wsCall } from './client'
import { operations } from './endpoints'

/**
 * Both operations are read-only GETs to Vista made by the server with its own token (see docs/SEAT_PLAN_READONLY_ENDPOINT.md).
 * The ASMX wraps the JSON text in <string>…</string>; an empty string means the server could not get an answer.
 */
async function jsonText(operation: string, request: SeatLayoutRequest, signal?: AbortSignal): Promise<unknown> {
  const root = await wsCall(operation, { cinemaid: request.cinemaId || env.cinemaId, sessionid: request.sessionId }, signal, env.seatPlanService)
  const text = root.textContent?.trim() ?? ''
  if (!text) throw new SeatLayoutError('api', 'The cinema system did not answer. Please try again shortly.')
  try {
    return JSON.parse(text) as unknown
  } catch {
    throw new SeatLayoutError('malformed', 'Seat layout is invalid: the answer is not readable.')
  }
}

/**
 * GetTicketPrices → price per AreaCategoryCode in currency units. A category whose tickets disagree on price, or have none, is left
 * out, so it shows "Price unavailable" instead of a guess.
 */
export function pricesByArea(raw: unknown): Record<string, number> {
  const tickets = typeof raw === 'object' && raw !== null ? (raw as { Tickets?: unknown }).Tickets : null
  if (!Array.isArray(tickets)) return {}
  const found = new Map<string, Set<number>>()
  for (const ticket of tickets as unknown[]) {
    if (typeof ticket !== 'object' || ticket === null) continue
    const { AreaCategoryCode: code, PriceInCents: cents } = ticket as { AreaCategoryCode?: unknown; PriceInCents?: unknown }
    if (typeof code !== 'string' || !code || typeof cents !== 'number' || !Number.isFinite(cents) || cents < 0) continue
    found.set(code, (found.get(code) ?? new Set()).add(cents))
  }
  const prices: Record<string, number> = {}
  for (const [code, cents] of found) if (cents.size === 1) prices[code] = [...cents][0]! / 100
  return prices
}

/**
 * Seat plan + prices for one session. The seat plan is required; prices are not, so a failed price call still shows the seats, with
 * "Price unavailable". No order is opened and nothing is held.
 */
export async function fetchSeatPlanLayout(request: SeatLayoutRequest, signal?: AbortSignal): Promise<SeatLayout> {
  const [plan, prices] = await Promise.allSettled([jsonText(operations.seatPlan, request, signal), jsonText(operations.ticketPrices, request, signal)])
  if (plan.status === 'rejected') throw plan.reason
  return parseSeatLayout(plan.value, prices.status === 'fulfilled' ? pricesByArea(prices.value) : {})
}
