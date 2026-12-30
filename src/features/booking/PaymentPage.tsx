import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError } from '@/api/errors'
import { cancelLivePayment, loadLivePayment, startPayment, type PayMethod } from '@/api/mvc/paymentPage'
import { env } from '@/config/env'
import { paths, toBooking } from '@/config/routes'
import { MissingBooking } from './BookingFrame'
import { LivePaymentView, type LiveState } from './LivePaymentView'
import { PaymentView } from './PaymentView'
import { useBookingContext } from './useBookingContext'

/**
 * With the handoff flag on, this page shows the SERVER's payment page (amounts, seats, timer, methods) in the React design and posts the
 * legacy pay and cancel forms. With the flag off it is the disabled prototype. Real payment happens only at the gateway the server picks.
 */
export default function PaymentPage() {
  const { context, carried, isPending, params } = useBookingContext()
  if (!context) return <MissingBooking isPending={isPending} />
  const back = toBooking('seats', context, carried)
  if (!env.mvcBookingHandoff) {
    return <PaymentView context={context} seats={params.get('seats')?.split(',').filter(Boolean) ?? []} amount={null} back={back} />
  }
  return <LivePayment />
}

function LivePayment() {
  const { context, carried } = useBookingContext()
  const [state, setState] = useState<LiveState>({ kind: 'loading' })
  const [secondsLeft, setSecondsLeft] = useState(0)
  const [busy, setBusy] = useState<'paying' | 'cancelling' | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const busyRef = useRef(false)
  const secondsRef = useRef(0)

  const seatsPage = context ? toBooking('seats', context, { cat: carried.cat ?? '', seats: carried.seats ?? '' }) : paths.home

  const load = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const payment = await loadLivePayment({ signal })
        secondsRef.current = payment.secondsLeft
        setSecondsLeft(payment.secondsLeft)
        setState({ kind: 'ready', payment })
      } catch (error) {
        if (signal?.aborted) return
        const message = error instanceof ApiError ? error.message : 'We could not load your booking. Please try again.'
        setState({ kind: 'error', message, recoverTo: seatsPage })
      }
    },
    [seatsPage],
  )

  useEffect(() => {
    const controller = new AbortController()
    void Promise.resolve().then(() => load(controller.signal))
    const onPageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return
      busyRef.current = false
      setBusy(null)
      void load()
    }
    window.addEventListener('pageshow', onPageShow)
    return () => {
      controller.abort()
      window.removeEventListener('pageshow', onPageShow)
    }
  }, [load])

  const cancel = useCallback(async (expired: boolean) => {
    if (busyRef.current && !expired) return
    busyRef.current = true
    setBusy('cancelling')
    setNotice(null)
    try {
      const result = await cancelLivePayment()
      if (result.cancelled) setState({ kind: expired ? 'expired' : 'cancelled' })
      else setNotice('We could not confirm the cancellation. Please try again.')
    } catch (error) {
      setNotice(error instanceof ApiError ? error.message : 'We could not cancel the booking. Please try again.')
    }
    busyRef.current = false
    setBusy(null)
  }, [])

  // Display countdown. The server owns the real timer; at zero it is asked to cancel, as the legacy page does.
  useEffect(() => {
    if (state.kind !== 'ready') return
    const id = window.setInterval(() => {
      secondsRef.current = Math.max(0, secondsRef.current - 1)
      setSecondsLeft(secondsRef.current)
      if (secondsRef.current === 0) {
        window.clearInterval(id)
        void cancel(true)
      }
    }, 1000)
    return () => window.clearInterval(id)
  }, [state.kind, cancel])

  if (!context) return null
  const pay = (method: PayMethod) => {
    if (busyRef.current || secondsRef.current <= 0) return
    busyRef.current = true
    setBusy('paying')
    startPayment(method, secondsRef.current) // the browser leaves; the server redirects to the gateway
  }

  return (
    <LivePaymentView
      context={context}
      state={state}
      secondsLeft={secondsLeft}
      busy={busy}
      notice={notice}
      back={toBooking('seats', context, carried)}
      home={paths.showtimes}
      onPay={pay}
      onCancel={() => void cancel(false)}
    />
  )
}
