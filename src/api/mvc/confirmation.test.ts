import { describe, expect, it } from 'vitest'
import { loadConfirmation, parseConfirmationHtml } from './confirmation'

// Shaped like Views/Confirmation/Index.cshtml, with placeholder values.
const page = `<section class="confirmation-block"><section class="confirmation-info-block">
<section class="left-block"><figure><img src="https://x.test/images/movies/100.jpg"></figure></section>
<section class="right-block"><h2><span>congratulations!</span>booking id 5551234 &nbsp;<br><img src="https://x.test/qr/5551234.png"></h2><h3>SAMPLE FILM</h3>
<ul class="movie-info"><li>English</li><li>PG12</li></ul></section></section>
<section class="confr-details-block"><ul class="confr-details-list">
<li><h3>25<sup>th</sup> Dec<span>date</span></h3></li><li><h3>10:30 PM<span>session</span></h3></li>
<li><h3>General<span>seat type</span></h3></li><li><h3>STANDARD<span>experiences</span></h3></li><li><h3>B12<span>seat selection</span></h3></li></ul></section>
<section class="ticket-info-block"><ul><li><h3>General<span>TYPE OF TICKET</span></h3></li><li><h3>01<span>QTY</span></h3></li><li><h3>3.5 KWD<span>COST</span></h3></li></ul></section>
<section class="fab-details"><ul><li><section class="left-block"><h3>Popcorn (1 nos)</h3></section><section class="right-block"><h3>(1.5 x 1)<span> 1.5 kWd</span></h3></section></li></ul></section>
<section class="confr-total-block"><h2>grand total<span>5 KWD</span></h2></section>
<section class="payment-block"><ul class="payment-list"><li><h3><span class="left-cont">payment result</span><span class="right-cont">CAPTURED</span></h3></li>
<li><h3><span class="left-cont">transaction id</span><span class="right-cont">0</span></h3></li></ul>
<h4>Thankyou for choosing SKY Cinemas.<span>Mobile - 55550000</span></h4></section></section>`

describe('booking confirmation page', () => {
  it('reads what the server printed', () => {
    const booking = parseConfirmationHtml(page)
    expect(booking).toMatchObject({ bookingId: '5551234', title: 'SAMPLE FILM', info: ['English', 'PG12'], quantity: '01', cost: '3.5 KWD', grandTotal: '5 KWD' })
    expect(booking?.facts.map((f) => [f.label, f.value])).toEqual([['Date', '25th Dec'], ['Session', '10:30 PM'], ['Seat type', 'General'], ['Experiences', 'STANDARD'], ['Seat selection', 'B12']])
    expect(booking?.food).toEqual([{ name: 'Popcorn (1 nos)', price: '1.5 kWd' }])
    expect(booking?.payment).toEqual([{ label: 'payment result', value: 'CAPTURED' }])
  })
  it('claims nothing when the server shows no confirmation (it redirects to its home page)', async () => {
    expect(parseConfirmationHtml('<html><body>home</body></html>')).toBeNull()
    expect(await loadConfirmation('not valid!')).toBeNull()
    const home = (async () => new Response('<html>home</html>')) as unknown as typeof fetch
    expect(await loadConfirmation('abcd1234', { fetcher: home })).toBeNull()
  })
  it('sends the read marker so the return rules leave this request alone', async () => {
    let seen: HeadersInit | undefined
    const spy = (async (_url: string, init: RequestInit) => {
      seen = init.headers
      return new Response(page)
    }) as unknown as typeof fetch
    expect(await loadConfirmation('abcd1234', { fetcher: spy })).not.toBeNull()
    expect(seen).toEqual({ 'X-Sky-Read': '1' })
  })
})
