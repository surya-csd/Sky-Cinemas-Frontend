import { describe, expect, it, vi } from 'vitest'
import { resolveNextStep } from './account'
import { cancelLivePayment, loadLivePayment, parsePaymentHtml } from './paymentPage'

/** The structure of Views/BookNow/Payment.cshtml, filled with the values the live page printed. */
const html = (extra = '', paymentStyle = 'display:block;') => `
<form id="frm_payment" action="/book-now/select-category/seat-selection/payment" method="post">
  <input type="hidden" id="strTimer" name="strTimer" value="292" />
  <input type="hidden" id="strPayment" name="strPayment" value="0" />
</form>
<section class="row">
  <figure class="imgmrs"><img src="/images/Movies/9999001580.jpg" /></figure>
  <section class="booking-conf-lt">
    <h3 class="mb10 hidden-xs">AVENGERS: DOOMSDAY <span class="pg radius5">PG12</span></h3>
    <ul class="booking-details">
      <li><p class="bc-detail"><span>&nbsp;</span> Date</p><p class="bc-cont"><span class="colon">:</span><span class="colontxt">22 Dec 2026</span></p></li>
      <li><p class="bc-detail"><span>&nbsp;</span> Time</p><p class="bc-cont"><span class="colon">:</span> <span class="colontxt">12:30 AM (LATE NIGHT)</span></p></li>
      <li><p class="bc-detail"><span>&nbsp;</span> Category</p><p class="bc-cont"><span class="colon">:</span>  <span class="colontxt">Bachelor</span></p></li>
      <li><p class="bc-detail"><span>&nbsp;</span> Quantity</p><p class="bc-cont"><span class="colon">:</span> <span class="colontxt">01</span></p></li>
      <li><p class="bc-detail"><span>&nbsp;</span> Seats</p><p class="bc-cont"><span class="colon">:</span> <span class="colontxt">A7</span></p></li>
    </ul>
    <section class="fab-total-price pay-total"><section class="left-block"><h4>AMOUNT</h4></section><section class="right-block"><h4>3.50 KWD</h4></section></section>
  </section>
  ${extra}
</section>
<section class="grand-total-block"><h2>GRAND TOTAL : <span>3.50 KWD</span></h2></section>
<strong id="lbl_timeleft">4:52</strong>
<section class="radio" id="paymentoption" style="${paymentStyle}">
  <input type="radio" id="CREDIT" /><input type="radio" id="KNET" /><input type="radio" id="PREPAID" />
</section>`

const food = `<section class="fab-items-list"><ul class="total-fab-price"><li><section class="col1">Popcorn</section><section class="col2">2 Nos</section><section class="col3">3.00 KWD</section></li></ul>
<section class="fab-total-price"><section class="right-block"><h4>3.00 KWD</h4></section></section></section>`

describe('parsePaymentHtml', () => {
  it('reads the details the server printed', () => {
    expect(parsePaymentHtml(html())).toEqual({
      movie: 'AVENGERS: DOOMSDAY', rating: 'PG12', posterUrl: '/images/Movies/9999001580.jpg',
      date: '22 Dec 2026', time: '12:30 AM (LATE NIGHT)', category: 'Bachelor', quantity: '01', seats: 'A7',
      amount: '3.50', food: [], foodTotal: '', grandTotal: '3.50', secondsLeft: 292,
      methods: { knet: true, credit: true, prepaid: true }, walletOnly: false, hasWallet: false,
    })
  })
  it('reads food items and detects wallet-only mode', () => {
    const page = parsePaymentHtml(html(food, 'display:none;'))
    expect(page?.food).toEqual([{ name: 'Popcorn', quantity: '2', price: '3.00' }])
    expect(page?.foodTotal).toBe('3.00')
    expect(page?.walletOnly).toBe(true)
  })
  it('returns null for any other page', () => {
    expect(parsePaymentHtml('<html><body>Error</body></html>')).toBeNull()
    expect(parsePaymentHtml('')).toBeNull()
  })
})

const respond = (body: string, url: string, init: { status?: number; redirected?: boolean } = {}) => {
  const response = new Response(body, { status: init.status ?? 200 })
  Object.defineProperty(response, 'url', { value: url })
  Object.defineProperty(response, 'redirected', { value: init.redirected ?? false })
  return response
}

describe('loadLivePayment', () => {
  it('GETs the payment page with credentials and parses it', async () => {
    const fetcher = vi.fn(async (_url: RequestInfo | URL, _init?: RequestInit) => respond(html(), 'https://x/book-now/select-category/seat-selection/payment'))
    const page = await loadLivePayment({ fetcher: fetcher as unknown as typeof fetch })
    expect(page.grandTotal).toBe('3.50')
    expect(fetcher).toHaveBeenCalledWith('/book-now/select-category/seat-selection/payment', expect.objectContaining({ credentials: 'include' }))
    expect(fetcher.mock.calls[0]?.[1]).not.toHaveProperty('method', 'POST')
  })
  it('a redirect to /error means the booking is gone', async () => {
    const fetcher = async () => respond('<html>Not found</html>', 'https://x/error', { redirected: true })
    await expect(loadLivePayment({ fetcher: fetcher as unknown as typeof fetch })).rejects.toMatchObject({ code: 'mvc_error' })
  })
  it('a page without the payment form is reported as an expired session', async () => {
    const fetcher = async () => respond('<html>hello</html>', 'https://x/book-now/select-category/seat-selection/payment')
    await expect(loadLivePayment({ fetcher: fetcher as unknown as typeof fetch })).rejects.toMatchObject({ code: 'session_expired' })
  })
  it('network failures are reported', async () => {
    const fetcher = async () => { throw new TypeError('x') }
    await expect(loadLivePayment({ fetcher: fetcher as unknown as typeof fetch })).rejects.toMatchObject({ code: 'network' })
  })
})

describe('cancelLivePayment', () => {
  const opaque = () => ({ status: 0, type: 'opaqueredirect', url: '', redirected: false }) as unknown as Response
  it('posts strPayment=0 without following the redirect, then proves the booking is gone', async () => {
    const calls: { url: string; init: RequestInit }[] = []
    const fetcher = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
      calls.push({ url: String(url), init: init ?? {} })
      return init?.method === 'POST' ? opaque() : respond('', 'https://x/error', { redirected: true })
    })
    expect(await cancelLivePayment({ fetcher: fetcher as unknown as typeof fetch })).toEqual({ cancelled: true })
    expect(calls[0]?.init).toMatchObject({ method: 'POST', redirect: 'manual', credentials: 'include' })
    expect(new URLSearchParams(String(calls[0]?.init.body)).get('strPayment')).toBe('0')
  })
  it('does not claim success while the server still serves the payment page', async () => {
    const fetcher = async (_u: RequestInfo | URL, init?: RequestInit) => (init?.method === 'POST' ? opaque() : respond(html(), 'https://x/book-now/select-category/seat-selection/payment'))
    expect(await cancelLivePayment({ fetcher: fetcher as unknown as typeof fetch })).toEqual({ cancelled: false })
  })
})

describe('resolveNextStep', () => {
  it('payment when the server lands on the payment page', async () => {
    const fetcher = async () => respond(html(), 'https://x/book-now/select-category/seat-selection/payment', { redirected: true })
    expect(await resolveNextStep({ fetcher: fetcher as unknown as typeof fetch })).toEqual({ kind: 'payment' })
  })
  it('the legacy page for anything else (food and drinks)', async () => {
    const fetcher = async () => respond('<html/>', 'https://x/book-now/foodandbeverage', { redirected: true })
    expect(await resolveNextStep({ fetcher: fetcher as unknown as typeof fetch })).toEqual({ kind: 'mvc', url: 'https://x/book-now/foodandbeverage' })
  })
  it('falls back to the legacy login URL when the answer cannot be read', async () => {
    const fetcher = async () => { throw new TypeError('cors') }
    expect(await resolveNextStep({ fetcher: fetcher as unknown as typeof fetch })).toEqual({ kind: 'mvc', url: '/book-now/login' })
  })
})
