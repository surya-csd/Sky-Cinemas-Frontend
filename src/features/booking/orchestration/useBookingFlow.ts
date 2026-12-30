import { useMemo } from 'react'
import { cancelOrder, holdSeats } from '@/api/bookingOrders'
import { sideEffectOperations } from '@/api/endpoints'
import { holdSeatsOnMvc } from '@/api/mvc/seatConfirm'
import { initMvcBookingSession } from '@/api/mvc/sessionInit'
import { env } from '@/config/env'
import { createBookingFlow } from './bookingFlow'

/** The flow wired to the real adapters. Every side effect stays behind its flag in config/env.ts. */
export function useBookingFlow() {
  return useMemo(
    () =>
      createBookingFlow(
        { hold: (input) => holdSeats(input), cancel: (id) => cancelOrder(id), mvcInit: (input) => initMvcBookingSession(input), mvcConfirm: (input) => holdSeatsOnMvc(input), storage: window.sessionStorage, now: Date.now },
        { wsHoldEnabled: env.liveSeatHold, mvcHandoffEnabled: env.mvcBookingHandoff },
      ),
    [],
  )
}

/** Fire-and-forget cancel for when the tab closes: a normal request would be cut off. Same form-encoded POST as wsCall. */
export function cancelOnExit(bookingInfoId: string) {
  navigator.sendBeacon(`${env.wsBaseUrl}/${sideEffectOperations.cancelOrder}`, new URLSearchParams({ BookingInfoID: bookingInfoId }))
}
