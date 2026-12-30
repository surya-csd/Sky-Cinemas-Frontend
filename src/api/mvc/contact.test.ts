import { describe, expect, it } from 'vitest'
import { parseContactReply, sendContact, validateContact, type ContactInput } from './contact'

const input: ContactInput = { name: 'A', email: 'a@b.com', mobile: '12345678', subject: 'Hi', message: 'Hello', captcha: '12345' }
const page = (text: string) => `<html><script>$('#sp_Error').css({'color':'#3c763d'});\n$("#sp_Error").text('${text}');</script></html>`

describe('contact us', () => {
  it('validates like the old page, and checks the mobile number', () => {
    expect(validateContact(input)).toEqual({})
    expect(Object.keys(validateContact({ ...input, email: 'x', mobile: 'abc', captcha: '' })).sort()).toEqual(['captcha', 'email', 'mobile'])
  })
  it('reads the server message', () => {
    expect(parseContactReply(page('Invalid security code'))).toBe('Invalid security code')
    expect(parseContactReply('<html></html>')).toBe('')
  })
  it('posts the legacy field names and claims success only from the thank-you text', async () => {
    let body = ''
    const ok = (async (url: string, init: RequestInit) => {
      body = String(init.body)
      expect(url).toMatch(/\/contact-us$/)
      return new Response(page('Thanks for contacting. We will reach you shortly.'))
    }) as unknown as typeof fetch
    expect(await sendContact(input, { fetcher: ok })).toMatchObject({ ok: true })
    expect(new URLSearchParams(body).get('strCaptcha')).toBe('12345')
    expect(new URLSearchParams(body).get('strSubject')).toBe('Hi')
  })
  it('reports a wrong code, a silent failure and a network error', async () => {
    const reply = (text: string) => (async () => new Response(text)) as unknown as typeof fetch
    expect(await sendContact(input, { fetcher: reply(page('Invalid security code')) })).toMatchObject({ ok: false, kind: 'invalid_captcha' })
    expect(await sendContact(input, { fetcher: reply('<html></html>') })).toMatchObject({ ok: false, kind: 'failed' })
    const down = (async () => { throw new TypeError('x') }) as unknown as typeof fetch
    expect(await sendContact(input, { fetcher: down })).toMatchObject({ ok: false, kind: 'network' })
  })
})
