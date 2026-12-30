import { ApiError } from '../errors'
import { env } from '@/config/env'

/**
 * The legacy site's "payment failed" and "booking failed" pages, read and shown in the React design.
 * Source: BookNowController.PaymentFailure / BookingFailure and Views/BookNow/PaymentFailure.cshtml, BookingFailure.cshtml.
 * The gateway (KNET, CyberSource) returns to fixed MVC addresses and the server then redirects to these pages with an encrypted booking id.
 * They are read-only (GET by id). React shows what the server printed and decides nothing: it never says a payment was refunded,
 * taken or confirmed beyond what the server's own page shows.
 */
export type FailureKind = 'payment' | 'booking'

export interface FailureDetails {
  amount: string
  result: string
  trackId: string
  paymentId: string
  transactionId: string
  referenceId: string
  /** The note the server prints under its heading (booking failure only), e.g. that it will recheck and e-mail. */
  notice: string
}

/** Results that mean the gateway took the money. Anything else (CANCELED, NOT CAPTURED, DENIED…) means the payment did not complete. */
export const paymentTookMoney = (result: string) => /^(captured|success|successful|approved|accept)$/i.test(result.trim())

/**
 * Marks a request as React reading the server's page. The IIS return rules (deploy/test/RETURN_FROM_PAYMENT.md) skip such a request, so
 * reading the old failure or confirmation page is never redirected back to /test/ (which would return this app instead of the data).
 */
export const readHeader = { 'X-Sky-Read': '1' }

const text = (node: Element | null | undefined) => (node?.textContent ?? '').replace(/\s+/g, ' ').trim()

/** The encrypted id is Base64 plus URL escapes. Anything else is not sent. */
export const isFailureId = (id: string | null | undefined): id is string => Boolean(id) && /^[A-Za-z0-9+/=_-]{4,128}$/.test(id as string)

export function parseFailureHtml(html: string): FailureDetails | null {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const rows = Array.from(doc.querySelectorAll('.booking-icons li'))
  if (rows.length === 0) return null
  const value = (label: string) => text(rows.find((row) => text(row.querySelector('.bc-detail')).toLowerCase() === label)?.querySelector('.colontxt')).replace(/\s*KWD$/i, '')
  const notice = Array.from(doc.querySelectorAll('.content-area h2')).map(text).find((line) => /^please wait/i.test(line)) ?? ''
  return {
    notice,
    amount: value('amount'),
    result: value('payment result'),
    trackId: value('payment track id'),
    paymentId: value('payment id'),
    transactionId: value('transaction id'),
    referenceId: value('reference id'),
  }
}

/** Null when the server has no record for this id (it then shows its generic error picture instead of details). */
export async function loadFailureDetails(kind: FailureKind, id: string, options: { fetcher?: typeof fetch; signal?: AbortSignal } = {}): Promise<FailureDetails | null> {
  if (!isFailureId(id)) return null
  const page = kind === 'booking' ? 'bookingfailure' : 'paymentfailure'
  try {
    const response = await (options.fetcher ?? fetch)(`${env.mvcBaseUrl}/booknow/${page}?id=${encodeURIComponent(id)}`, { credentials: 'include', headers: readHeader, signal: options.signal })
    return response.ok ? parseFailureHtml(await response.text()) : null
  } catch (error) {
    if (options.signal?.aborted) throw error
    throw new ApiError('We could not reach SKY Cinemas. Check your connection.', null, 'network')
  }
}

/**
 * A plain marker cookie set when the customer leaves for the gateway. The server owner's IIS rule (deploy/test/RETURN_FROM_PAYMENT.md)
 * uses it to bring a customer who started in /test/ back to /test/ after a cancelled or failed payment, and leaves everyone else on the
 * old pages. It holds no customer data and expires after 30 minutes.
 */
export const bookingReturnCookie = 'sky_booking_return=test; path=/; max-age=1800; samesite=lax'
export function markBookingReturnToTest() {
  if (typeof document !== 'undefined') document.cookie = bookingReturnCookie
}

/** Removes the marker once the customer is back in /test/, so later visits to the old pages are never redirected. */
export function clearBookingReturnMarker() {
  if (typeof document !== 'undefined') document.cookie = 'sky_booking_return=; path=/; max-age=0; samesite=lax'
}
