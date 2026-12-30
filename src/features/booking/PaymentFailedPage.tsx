import { useEffect, useState } from 'react'
import { formatKWDOrNull } from '@/lib/currency'
import { useSearchParams } from 'react-router'
import { clearBookingReturnMarker, loadFailureDetails, isFailureId, paymentTookMoney, type FailureDetails, type FailureKind } from '@/api/mvc/paymentResult'
import { CalendarDays, CircleX, TriangleAlert } from 'lucide-react'
import { FocusHeader } from '@/components/layout/FocusHeader'
import { Page } from '@/components/layout/Page'
import { Alert, Badge, ButtonLink, Panel, Spinner, Stepper } from '@/components/ui'
import { paths } from '@/config/routes'
import styles from './PaymentFailedPage.module.css'
import { bookingSteps, step } from './steps'

/**
 * Where a customer lands after the KNET or credit card page returned unpaid (cancelled, declined, timed out), or after a paid order could
 * not be completed. It shows the server's own record; it never says whether money was taken beyond the "Payment Result" the server prints.
 */
export default function PaymentFailedPage() {
  const [params] = useSearchParams()
  const id = params.get('id')
  const kind: FailureKind = params.get('type') === 'booking' ? 'booking' : 'payment'
  const [state, setState] = useState<{ status: 'loading' } | { status: 'done'; details: FailureDetails | null } | { status: 'error' }>({ status: 'loading' })

  useEffect(() => {
    clearBookingReturnMarker()
    if (!isFailureId(id)) return
    const controller = new AbortController()
    loadFailureDetails(kind, id, { signal: controller.signal }).then(
      (details) => setState({ status: 'done', details }),
      () => !controller.signal.aborted && setState({ status: 'error' }),
    )
    return () => controller.abort()
  }, [id, kind])

  const loading = isFailureId(id) && state.status === 'loading'
  const details = state.status === 'done' ? state.details : null
  // The server's own result decides the wording: only a result that says the gateway took the money is reported as a booking problem.
  const bookingProblem = details ? paymentTookMoney(details.result) : false
  const rows: [string, string][] = details
    ? [
        ['Amount', formatKWDOrNull(details.amount)],
        ['Payment result', details.result],
        ['Payment track ID', details.trackId],
        ['Payment ID', details.paymentId],
        ['Transaction ID', details.transactionId && details.transactionId !== '0' ? details.transactionId : ''],
        ['Reference ID', details.referenceId && details.referenceId !== '0' ? details.referenceId : ''],
      ].filter((row): row is [string, string] => Boolean(row[1]))
    : []

  const amountRow = rows.find(([label]) => label === 'Amount')
  const factRows = rows.filter(([label]) => label !== 'Amount')

  return (
    <>
      <FocusHeader center={<Stepper steps={bookingSteps} current={step.payment} />} right={<Badge tone={bookingProblem ? 'warning' : 'danger'}>{bookingProblem ? 'Booking not completed' : 'Payment not completed'}</Badge>} />
      <Page title="Payment result" bare size="narrow">
        <Panel edge="none" className={`${styles.hero} ${bookingProblem ? styles.warn : ''}`}>
          <span className={styles.badge}>{bookingProblem ? <TriangleAlert size={40} aria-hidden="true" /> : <CircleX size={40} aria-hidden="true" />}</span>
          <h1>{bookingProblem ? 'Your booking could not be completed' : 'Your payment was not completed'}</h1>
          {loading ? (
            <Spinner label="Loading the payment result" />
          ) : (
            <p className={styles.lead}>
              {bookingProblem
                ? 'The booking could not be completed after the payment step. Please keep the references below and contact SKY Cinemas.'
                : 'The payment was cancelled or did not go through. You can choose your showtime and try again.'}
            </p>
          )}
        </Panel>

        {!loading && details?.notice && <Alert tone="info">{details.notice}</Alert>}
        {!loading && state.status === 'error' && <Alert tone="warning">We could not load the payment details. Please check your connection.</Alert>}

        {!loading && rows.length > 0 && (
          <Panel edge="gold" className={styles.record}>
            <div className={styles.recordHead}>
              <h2>Payment details</h2>
              {amountRow && (
                <p className={styles.amount}>
                  <span>Amount</span>
                  <strong>{amountRow[1]}</strong>
                </p>
              )}
            </div>
            {factRows.length > 0 && (
              <dl className={styles.facts} aria-label="Payment details">
                {factRows.map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </Panel>
        )}

        {!loading && (
          <div className={styles.actions}>
            <ButtonLink to={paths.showtimes}>
              <CalendarDays size={16} aria-hidden="true" /> Choose a showtime
            </ButtonLink>
            <ButtonLink variant="secondary" to={paths.home}>
              Back to home
            </ButtonLink>
          </div>
        )}
      </Page>
    </>
  )
}
