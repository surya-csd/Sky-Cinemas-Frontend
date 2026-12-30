import { describe, expect, it, vi } from 'vitest'
import { isFailureId, loadFailureDetails, markBookingReturnToTest, parseFailureHtml, paymentTookMoney } from './paymentResult'

const html = `<section class="booking-conf-lt"><ul class="booking-icons">
<li><p class="bc-detail"><span>&nbsp;</span> Amount</p><p class="bc-cont"><span class="colon">:</span><span class="colontxt"> 2.00 KWD</span></p></li>
<li><p class="bc-detail"><span>&nbsp;</span> Payment Result</p><p class="bc-cont"><span class="colon">:</span><span class="colontxt"> CANCELED</span></p></li>
<li><p class="bc-detail"><span>&nbsp;</span> Payment Track ID</p><p class="bc-cont"><span class="colon">:</span><span class="colontxt"> 4096</span></p></li>
<li><p class="bc-detail"><span>&nbsp;</span> Payment ID</p><p class="bc-cont"><span class="colon">:</span><span class="colontxt"> 1016356</span></p></li>
<li><p class="bc-detail"><span>&nbsp;</span> Transaction ID</p><p class="bc-cont"><span class="colon">:</span><span class="colontxt"> 0</span></p></li>
</ul></section>`

describe('payment failure page', () => {
  it('reads the details the server printed', () => {
    expect(parseFailureHtml(html)).toEqual({ amount: '2.00', result: 'CANCELED', trackId: '4096', paymentId: '1016356', transactionId: '0', referenceId: '', notice: '' })
  })
  it('reads the booking-failure note', () => {
    expect(parseFailureHtml(`<section class="content-area"><h2>OOPS</h2><h2>Please wait for another 10 mins,We will recheck.</h2></section>` + html)?.notice).toBe('Please wait for another 10 mins,We will recheck.')
    expect(paymentTookMoney('CAPTURED')).toBe(true)
    expect(paymentTookMoney('CANCELED')).toBe(false)
    expect(paymentTookMoney('NOT CAPTURED')).toBe(false)
  })
  it('returns null for the server generic error picture', () => {
    expect(parseFailureHtml('<h2><img src="/images/error-session1.jpg"/></h2>')).toBeNull()
  })
  it('only sends well-formed ids', async () => {
    expect(isFailureId('ed6WwD5SWUc=')).toBe(true)
    expect(isFailureId('a b')).toBe(false)
    expect(isFailureId('<script>')).toBe(false)
    const fetcher = vi.fn()
    expect(await loadFailureDetails('payment', '<x>', { fetcher: fetcher as unknown as typeof fetch })).toBeNull()
    expect(fetcher).not.toHaveBeenCalled()
  })
  it('GETs the matching legacy page with the encoded id', async () => {
    const fetcher = vi.fn(async (_u: RequestInfo | URL, _i?: RequestInit) => new Response(html))
    await loadFailureDetails('booking', 'ed6W+D5/Uc=', { fetcher: fetcher as unknown as typeof fetch })
    expect(fetcher.mock.calls[0]?.[0]).toBe('/booknow/bookingfailure?id=ed6W%2BD5%2FUc%3D')
    await loadFailureDetails('payment', 'abcd', { fetcher: fetcher as unknown as typeof fetch })
    expect(fetcher.mock.calls[1]?.[0]).toBe('/booknow/paymentfailure?id=abcd')
  })
  it('sets only the marker cookie', () => {
    markBookingReturnToTest()
    expect(document.cookie).toContain('sky_booking_return=test')
    expect(document.cookie).not.toContain('sky_ui=test')
  })
})
