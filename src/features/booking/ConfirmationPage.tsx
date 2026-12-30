import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { loadConfirmation, type ConfirmedBooking } from '@/api/mvc/confirmation'
import { clearBookingReturnMarker, isFailureId } from '@/api/mvc/paymentResult'
import { FocusHeader } from '@/components/layout/FocusHeader'
import { Page } from '@/components/layout/Page'
import { Alert, ButtonLink, Panel, Spinner } from '@/components/ui'
import { paths } from '@/config/routes'
import { ConfirmationView } from './ConfirmationView'
import { ConfirmedView } from './ConfirmedView'

/**
 * Where a paid booking lands in /test/. The server (see deploy/test/RETURN_FROM_PAYMENT.md) sends the customer here with the encrypted
 * booking id; the page is the server's own confirmation, read and shown in the new design. Without an id, or when the server does not
 * confirm it, nothing is claimed.
 */
export default function ConfirmationPage() {
  const id = useSearchParams()[0].get('id')
  const [state, setState] = useState<{ status: 'loading' } | { status: 'done'; booking: ConfirmedBooking | null } | { status: 'error' }>({ status: 'loading' })

  useEffect(() => {
    clearBookingReturnMarker()
    if (!isFailureId(id)) return
    const controller = new AbortController()
    loadConfirmation(id, { signal: controller.signal }).then(
      (booking) => setState({ status: 'done', booking }),
      () => !controller.signal.aborted && setState({ status: 'error' }),
    )
    return () => controller.abort()
  }, [id])

  if (!isFailureId(id)) return <ConfirmationView booking={null} />
  if (state.status === 'loading') {
    return (
      <>
        <FocusHeader />
        <Spinner size="page" label="Loading your booking" hint="Checking your confirmation" />
      </>
    )
  }
  if (state.status === 'done' && state.booking) return <ConfirmedView booking={state.booking} />
  return (
    <>
      <FocusHeader />
      <Page title="Booking confirmation" bare size="narrow">
        <Panel edge="none">
          <h1>We could not show this booking</h1>
          <Alert tone={state.status === 'error' ? 'warning' : 'info'}>
            {state.status === 'error'
              ? 'We could not reach SKY Cinemas. Please check your connection and try again.'
              : 'This booking is not confirmed yet. If you were charged, you will receive an e-mail and SMS from SKY Cinemas, or contact us with your payment reference.'}
          </Alert>
          <ButtonLink to={paths.contact}>Contact us</ButtonLink> <ButtonLink to={paths.home} variant="secondary">Back to Home</ButtonLink>
        </Panel>
      </Page>
    </>
  )
}
