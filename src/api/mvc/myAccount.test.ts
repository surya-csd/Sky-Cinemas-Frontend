import { describe, expect, it, vi } from 'vitest'
import { linkMovieCard, loadMyAccount, parseAccountHtml, resendConfirmation, updateProfile } from './myAccount'

const row = (cells: string[], info: string, extra = '') =>
  `<li><p>${cells.map((c, i) => `<span class="td${i === 4 ? 2 : 1}">${c}</span>`).join('')}<span class="th3"><input type="button" value="Send" onclick="resendSMSHistory(${info})" /></span>${extra}</p></li>`

const page = (card: string) => `
<section class="myact-hr-shadow"><h2>Asha</h2>
 <p><span class="pr15">Email ID:</span>asha@example.com</p>
 <p><span class="pr20">Mobile:</span>55512345</p>
 <p><span class="pr20">Wallet Points:</span>1.5</p></section>
<div id="tab_b"><input id="txtfirstname" value="Asha"><input id="txtlastname" value="NA"><input id="txtemail" value="asha@example.com"><input id="txtmobile" value="55512345"><input id="txtadd1" value=""><input id="txtadd2" value="Salmiya"></div>
<div class="outer-table"><ul class="my-account-table-cont"><li><p><span class="th1">Movie</span></p></li>
${row(['KING', '8419', '28 Dec, 8:30 PM', '27 Dec, 9:00 PM', '1', 'D1', '3.500 KWD', 'KNET'], '77')}
${row(['DUNE', '8100', '20 Dec, 8:30 PM', '19 Dec, 9:00 PM', '2', 'A1,A2', '7.000 KWD', 'CC'], '78', '<span class="td3">Cancelled</span>')}
</ul></div>
<div id="tab_e">${card}</div>`

const noCard = '<input id="txtPrepaidCardNumber" name="txtPrepaidCardNumber">'
const withCard = '<strong>1234567890129857</strong><strong>20.000 KWD</strong><strong>240</strong><strong>1</strong>'

describe('parseAccountHtml', () => {
  it('reads the profile, bookings and an unlinked card', () => {
    const account = parseAccountHtml(page(noCard))!
    expect(account).toMatchObject({ name: 'Asha', email: 'asha@example.com', mobile: '55512345', walletPoints: '1.5', card: null })
    expect(account.profile).toMatchObject({ firstName: 'Asha', lastName: '', address1: '', address2: 'Salmiya' })
    expect(account.bookings).toHaveLength(2)
    expect(account.bookings[0]).toMatchObject({ id: '8419', infoId: '77', movie: 'KING', seats: 'D1', amount: '3.500 KWD', payment: 'KNET', cancelled: false })
    expect(account.bookings[1]?.cancelled).toBe(true)
  })

  it('reads a linked card', () => {
    expect(parseAccountHtml(page(withCard))!.card).toEqual({ number: '1234567890129857', balance: '20.000 KWD', loyaltyPoints: '240', freeTickets: '1' })
  })

  it('returns null for a page that is not the account page', () => {
    expect(parseAccountHtml('<html><body>Login</body></html>')).toBeNull()
  })
})

describe('loadMyAccount', () => {
  it('reports a signed-out visitor when the server sends them to /login', async () => {
    const fetcher = vi.fn(async () => ({ ok: true, status: 200, redirected: true, url: 'http://x/login', text: async () => '' }) as unknown as Response)
    await expect(loadMyAccount({ fetcher: fetcher as unknown as typeof fetch })).rejects.toMatchObject({ code: 'unauthorized' })
  })
})

describe('account changes', () => {
  const signedIn = () => 'UDID=abc; loggedin=1'
  const answer = (html: string) => vi.fn(async () => new Response(html, { status: 200 })) as unknown as typeof fetch

  it('updates the profile with NA for empty optional fields', async () => {
    const fetcher = answer('<div class="alert alert-success">Profile updated successfully.</div>')
    const result = await updateProfile({ firstName: 'Asha', lastName: '', mobile: '55512345', address1: '', address2: '' }, { fetcher, readCookies: signedIn })
    expect(result).toEqual({ ok: true, message: 'Profile updated successfully.' })
    const init = vi.mocked(fetcher).mock.calls[0]?.[1] as RequestInit
    const body = new URLSearchParams(String(init.body))
    expect(Object.fromEntries(body)).toMatchObject({ strType: '2', strFirstName: 'Asha', strLastName: 'NA', strMobile: '55512345', strAddress1: 'NA' })
  })

  it('rejects a bad mobile without sending', async () => {
    const fetcher = answer('')
    expect(await updateProfile({ firstName: 'A', lastName: '', mobile: 'abc', address1: '', address2: '' }, { fetcher, readCookies: signedIn })).toMatchObject({ ok: false, kind: 'invalid' })
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('links a card only when the server says it saved it', async () => {
    const saved = answer('<span id="sp_ErrorPrepaid">Sky Movie Card Number Saved Successfully</span>')
    expect(await linkMovieCard('1234567890129857', { fetcher: saved, readCookies: signedIn })).toMatchObject({ ok: true })
    const bad = answer('<span id="sp_ErrorPrepaid">Invalid card number</span>')
    expect(await linkMovieCard('1234567890129857', { fetcher: bad, readCookies: signedIn })).toEqual({ ok: false, kind: 'rejected', message: 'Invalid card number' })
  })

  it('resends a confirmation and reads the server answer', async () => {
    const yes = vi.fn(async () => new Response('"Y"', { status: 200 })) as unknown as typeof fetch
    expect(await resendConfirmation('sms', '77', { fetcher: yes })).toBe(true)
    expect(vi.mocked(yes).mock.calls[0]?.[0]).toBe('/my-account/resendSMSHistory')
    expect(await resendConfirmation('mail', '77', { fetcher: vi.fn(async () => new Response('"N"')) as unknown as typeof fetch })).toBe(false)
  })
})
