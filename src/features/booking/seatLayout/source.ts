import { fetchSeatPlanLayout } from '@/api/seatPlanWs'
import { fetchSeatLayout } from '@/api/seatLayoutWs'
import { readSeatLayoutFromMvc } from '@/api/mvc/seatPage'
import { env } from '@/config/env'
import type { SeatLayoutSource } from './types'

/**
 * The seat map comes from one of three places, all off until their flag is set after an approved live run:
 *  - VITE_SEAT_PLAN_API: read-only GetSeatPlan + GetTicketPrices (preferred: no order is opened at all).
 *  - VITE_LIVE_MVC_SEATS: the existing MVC booking pages (preferred: the legacy site already works).
 *  - VITE_LIVE_SEAT_LAYOUT: ASMX GetSeatLayoutNew (not deployed on the live service).
 * Each opens and cancels a temporary Vista order on the server, as the legacy site does for every visitor.
 */
export const seatLayoutSource: SeatLayoutSource | null = env.seatPlanApi
  ? (request, signal) => fetchSeatPlanLayout(request, signal)
  : env.liveMvcSeats
  ? (request, signal) => readSeatLayoutFromMvc(request, { signal })
  : env.liveSeatLayout
    ? (request, signal) => fetchSeatLayout(request, signal)
    : null
