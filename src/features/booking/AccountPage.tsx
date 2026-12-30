import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { isSignedIn, resolveNextStep, loginGuest, loginRegistered, requestPasswordEmail, type AccountResult } from '@/api/mvc/account'
import { leaveToMvc } from '@/api/mvc/leave'
import { bookingCookieValues, isBookingCookieFormat } from '@/api/mvc/sessionInit'
import { env } from '@/config/env'
import { toBooking, toMovie } from '@/config/routes'
import { AccountView } from './AccountView'
import { MissingBooking } from './BookingFrame'
import { useBookingFlow } from './orchestration/useBookingFlow'
import { useBookingContext } from './useBookingContext'

const readJar = () => (typeof document === 'undefined' ? '' : document.cookie)

/**
 * The sign-in step between holding the seats and paying. It only runs while a seat handoff is recorded for this showing and the booking
 * cookie is alive. Sign-in, guest login and registration are POSTs to the legacy site's own endpoints (api/mvc/account.ts); the server
 * decides everything, and the next page (F&B or payment) is reached by a plain GET of /book-now/login that the server redirects itself.
 * Nothing about the customer is stored here. Off unless VITE_MVC_BOOKING_HANDOFF is exactly "true".
 */
export default function AccountPage() {
  const { context, carried, isPending, params } = useBookingContext()
  const flow = useBookingFlow()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [, refresh] = useState(0)
  const busyRef = useRef(false)

  // The browser may restore this page from its back/forward cache after leaving for the booking server; the forms must work again.
  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return
      busyRef.current = false
      setBusy(false)
      refresh((n) => n + 1)
    }
    window.addEventListener('pageshow', onPageShow)
    return () => window.removeEventListener('pageshow', onPageShow)
  }, [])

  // Already signed in: there is nothing to ask, so the step is skipped and the server's next page (payment) opens at once. The step is
  // replaced in the history so Back from payment returns to the summary instead of bouncing forward again.
  const autoRan = useRef(false)
  useEffect(() => {
    if (!context || !env.mvcBookingHandoff || autoRan.current) return
    const jar = readJar()
    const values = bookingCookieValues(jar)
    const live = values.length === 1 && Boolean(values[0]) && isBookingCookieFormat(values[0] as string)
    if (!live || !flow.handedOff(context.sessionId) || !isSignedIn(jar)) return
    autoRan.current = true
    busyRef.current = true
    queueMicrotask(() => setBusy(true))
    void resolveNextStep().then((next) => {
      if (next.kind === 'payment') void navigate(toBooking('payment', context, carried), { replace: true })
      else leaveToMvc(next.url)
    })
  }, [context, flow, carried, navigate])

  if (!context) return <MissingBooking isPending={isPending} />

  const seats = params.get('seats')?.split(',').filter(Boolean) ?? []
  const summary = toBooking('seats', context, carried)
  const seatsPage = toBooking('seats', context, { cat: carried.cat ?? '', seats: carried.seats ?? '' })
  const changeTo = `${toMovie(context.movieId)}?${new URLSearchParams({ date: context.date, session: context.sessionId, cat: carried.cat ?? 'general' })}#book`
  const cookies = readJar()
  const bookingValues = bookingCookieValues(cookies)
  const liveBooking = bookingValues.length === 1 && Boolean(bookingValues[0]) && isBookingCookieFormat(bookingValues[0] as string)

  const blocked = !env.mvcBookingHandoff
    ? { message: 'Sign-in is not available yet.', actionTo: summary, actionLabel: 'Back to summary' }
    : !flow.handedOff(context.sessionId)
      ? { message: 'Your seats are not being held. The hold may have expired, so please choose your seats again.', actionTo: seatsPage, actionLabel: 'Choose seats again', changeTo }
      : !liveBooking
        ? { message: 'Your booking session has expired. Please choose your showtime and seats again.', actionTo: seatsPage, actionLabel: 'Choose seats again', changeTo }
        : undefined

  // Asks the server where the booking goes next. The payment page opens in the React design; any other page (F&B) is the legacy site.
  const proceed = () => {
    void resolveNextStep().then((next) => {
      if (next.kind === 'payment') void navigate(toBooking('payment', context, carried))
      else leaveToMvc(next.url)
    })
  }

  const run = (attempt: () => Promise<AccountResult>) => {
    if (busyRef.current) return
    busyRef.current = true
    setBusy(true)
    setError(null)
    void attempt().then((result) => {
      if (result.ok) {
        void queryClient.invalidateQueries({ queryKey: ['session'] })
        proceed() // the server picks F&B or payment. busy stays on while the next page opens.
        return
      }
      busyRef.current = false
      setBusy(false)
      setError(result.message)
      if (result.kind === 'booking_expired') refresh((n) => n + 1)
    })
  }

  return (
    <AccountView
      context={context}
      seats={seats}
      back={summary}
      blocked={blocked}
      signedIn={isSignedIn(cookies)}
      busy={busy}
      error={error}
      actions={{
        guest: (input) => run(() => loginGuest(input)),
        login: (input) => run(() => loginRegistered(input)),
        forgot: (email) => requestPasswordEmail(email),
        continueSignedIn: () => {
          if (busyRef.current) return
          busyRef.current = true
          setBusy(true)
          proceed()
        },
      }}
    />
  )
}
