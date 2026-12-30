import { describe, expect, it, vi } from 'vitest'
import { continueBookingUrl, isSignedIn, loginGuest, loginRegistered, parseServerMessage, registerAccount, requestPasswordEmail, siteForgotPassword, siteLogin, siteRegister, changePassword } from './account'

const booking = btoa('x'.padEnd(48, '.'))
const redirect = () => ({ status: 0, type: 'opaqueredirect', url: '', redirected: false }) as unknown as Response
const page = (html: string) => new Response(html, { status: 200 })
const danger = (text: string) => page(`<div class="alert alert-danger"><strong>Error:</strong> ${text}</div>`)

/** A fake cookie jar and server. `signIn` is what a successful POST makes the server set. All fetches are mocked. */
function setup(options: { jar?: string; answer?: () => Response; signIn?: boolean; fail?: Error } = {}) {
  let jar = options.jar ?? `ASP.NET_SessionId=z; ckBookingInfo=${booking}`
  const calls: { url: string; init: RequestInit; body: URLSearchParams }[] = []
  const fetcher = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {}, body: new URLSearchParams(String(init?.body)) })
    if (options.fail) throw options.fail
    if (options.signIn) jar += '; UDID=abc; loggedin=1'
    return (options.answer ?? redirect)()
  })
  return { calls, fetcher: fetcher as unknown as typeof fetch, readCookies: () => jar }
}

const guest = { name: 'Asha', email: 'asha@example.com', mobile: '55512345' }

describe('guest login', () => {
  it('posts the legacy guest fields without following the redirect, and succeeds only when the server signed in', async () => {
    const env = setup({ signIn: true })
    expect(await loginGuest(guest, env)).toEqual({ ok: true })
    expect(env.calls).toHaveLength(1)
    expect(env.calls[0]?.url).toBe('/book-now/login')
    expect(env.calls[0]?.init).toMatchObject({ method: 'POST', credentials: 'include', redirect: 'manual' })
    expect(Object.fromEntries(env.calls[0]!.body)).toEqual({ Name: 'Asha', EmailID: 'asha@example.com', Mobile: '55512345', Password: '', BtnFrom: 'Guest', Register: '1' })
  })

  it('shows the server message when the account already exists', async () => {
    const env = setup({ answer: () => danger('User already exist. Please login to your account.') })
    expect(await loginGuest(guest, env)).toEqual({ ok: false, kind: 'rejected', message: 'User already exist. Please login to your account.' })
  })

  it('does not call a redirect a success when no sign-in cookie appeared', async () => {
    const env = setup()
    expect(await loginGuest(guest, env)).toMatchObject({ ok: false, kind: 'unexpected' })
  })

  it('sends nothing for invalid input', async () => {
    const env = setup({ signIn: true })
    expect(await loginGuest({ ...guest, email: 'nope' }, env)).toMatchObject({ ok: false, kind: 'invalid' })
    expect(env.calls).toHaveLength(0)
  })
})

describe('registered sign in', () => {
  it('posts email and password as the legacy Login button does', async () => {
    const env = setup({ signIn: true })
    expect(await loginRegistered({ email: ' a@b.com ', password: 'pw12' }, env)).toEqual({ ok: true })
    expect(Object.fromEntries(env.calls[0]!.body)).toEqual({ Name: '', EmailID: 'a@b.com', Mobile: '', Password: 'pw12', BtnFrom: 'Login', Register: '0' })
  })

  it('shows Invalid Email or Password. from the server page', async () => {
    const env = setup({ answer: () => danger('Invalid Email or Password.') })
    expect(await loginRegistered({ email: 'a@b.com', password: 'bad' }, env)).toEqual({ ok: false, kind: 'rejected', message: 'Invalid Email or Password.' })
  })

  it('reports an unreadable 200 page as unexpected, not as success', async () => {
    const env = setup({ answer: () => page('<html></html>') })
    expect(await loginRegistered({ email: 'a@b.com', password: 'x' }, env)).toMatchObject({ ok: false, kind: 'unexpected' })
  })
})

describe('registration', () => {
  const reg = { ...guest, password: 'pass1', confirm: 'pass1', terms: true }

  it('posts to /register and never follows its redirect to the home page (which would cancel the hold)', async () => {
    const env = setup({ signIn: true })
    expect(await registerAccount(reg, env)).toEqual({ ok: true })
    expect(env.calls[0]?.url).toBe('/register')
    expect(env.calls[0]?.init.redirect).toBe('manual')
    expect(Object.fromEntries(env.calls[0]!.body)).toEqual({ Name: 'Asha', EmailID: 'asha@example.com', Mobile: '55512345', Password: '', CreatePwd: 'pass1', ConfirmPwd: 'pass1', BtnFrom: 'Guest', Register: '1' })
  })

  it('shows User Already Registered.', async () => {
    const env = setup({ answer: () => danger('User Already Registered.') })
    expect(await registerAccount(reg, env)).toMatchObject({ ok: false, message: 'User Already Registered.' })
  })

  it('rejects mismatched passwords and missing terms locally', async () => {
    const env = setup({ signIn: true })
    expect(await registerAccount({ ...reg, confirm: 'other' }, env)).toMatchObject({ ok: false, kind: 'invalid', message: 'Passwords do not match.' })
    expect(await registerAccount({ ...reg, terms: false }, env)).toMatchObject({ ok: false, kind: 'invalid' })
    expect(env.calls).toHaveLength(0)
  })
})

describe('shared edge cases', () => {
  it('sends nothing without a live booking cookie', async () => {
    for (const jar of ['ASP.NET_SessionId=z', 'ckBookingInfo=not-valid!']) {
      const env = setup({ jar, signIn: true })
      expect(await loginGuest(guest, env)).toMatchObject({ ok: false, kind: 'booking_expired' })
      expect(env.calls).toHaveLength(0)
    }
  })

  it('skips the POST when the server already signed this browser in', async () => {
    const env = setup({ jar: `ckBookingInfo=${booking}; UDID=abc; loggedin=1` })
    expect(await loginRegistered({ email: 'a@b.com', password: 'x' }, env)).toEqual({ ok: true, already: true })
    expect(env.calls).toHaveLength(0)
  })

  it('maps network failures and timeouts', async () => {
    const env = setup({ fail: new TypeError('Failed to fetch') })
    expect(await loginGuest(guest, env)).toMatchObject({ ok: false, kind: 'network' })
  })

  it('isSignedIn needs loggedin=1 and an UDID', () => {
    expect(isSignedIn('UDID=a; loggedin=1')).toBe(true)
    expect(isSignedIn('loggedin=1')).toBe(false)
    expect(isSignedIn('UDID=a; loggedin=0')).toBe(false)
  })

  it('continues through the server own /book-now/login', () => {
    expect(continueBookingUrl()).toMatch(/\/book-now\/login$/)
  })
})

describe('forgot password', () => {
  it('shows the server success text', async () => {
    const env = setup({ answer: () => page('<div class="alert alert-success">Password Sent Successfully.</div>') })
    expect(await requestPasswordEmail('a@b.com', env)).toEqual({ ok: true, message: 'Password Sent Successfully.' })
    expect(env.calls[0]?.body.get('BtnFrom')).toBe('Forgot')
  })

  it('shows Email Does not Exist.', async () => {
    const env = setup({ answer: () => danger('Email Does not Exist.') })
    expect(await requestPasswordEmail('a@b.com', env)).toMatchObject({ ok: false, message: 'Email Does not Exist.' })
  })

  it('needs a valid email first', async () => {
    const env = setup()
    expect(await requestPasswordEmail('', env)).toMatchObject({ ok: false, kind: 'invalid' })
    expect(env.calls).toHaveLength(0)
  })
})

describe('parseServerMessage', () => {
  it('strips the Error: prefix and whitespace', () => {
    expect(parseServerMessage('<div class="alert-danger"><b>Error:</b>  Invalid   Email or Password. </div>')).toEqual({ error: 'Invalid Email or Password.', success: undefined })
    expect(parseServerMessage('')).toEqual({})
  })
})

describe('the site\'s own login and sign-up (outside a booking)', () => {
  const noBooking = 'ASP.NET_SessionId=z'

  it('signs in at /login without needing a held booking, and only the server cookies count', async () => {
    const env = setup({ jar: noBooking, signIn: true })
    expect(await siteLogin({ email: 'a@example.com', password: 'pw12' }, env)).toEqual({ ok: true })
    expect(env.calls[0]?.url).toBe('/login')
    expect(env.calls[0]?.init).toMatchObject({ method: 'POST', redirect: 'manual' })
    expect(Object.fromEntries(env.calls[0]!.body)).toMatchObject({ EmailID: 'a@example.com', Password: 'pw12', BtnFrom: 'Login' })
  })

  it('shows the server message for a wrong password, and a redirect without cookies is not a success', async () => {
    expect(await siteLogin({ email: 'a@example.com', password: 'bad' }, setup({ jar: noBooking, answer: () => danger('Invalid Email or Password.') }))).toEqual({ ok: false, kind: 'rejected', message: 'Invalid Email or Password.' })
    expect(await siteLogin({ email: 'a@example.com', password: 'bad' }, setup({ jar: noBooking }))).toMatchObject({ ok: false, kind: 'unexpected' })
  })

  it('creates an account at /register and signs in', async () => {
    const env = setup({ jar: noBooking, signIn: true })
    const input = { ...guest, password: 'abcd', confirm: 'abcd', terms: true }
    expect(await siteRegister(input, env)).toEqual({ ok: true })
    expect(env.calls[0]?.url).toBe('/register')
    expect(Object.fromEntries(env.calls[0]!.body)).toMatchObject({ Name: 'Asha', CreatePwd: 'abcd', ConfirmPwd: 'abcd', BtnFrom: 'Guest' })
    expect(await siteRegister({ ...input, confirm: 'zzzz' }, env)).toMatchObject({ ok: false, kind: 'invalid' })
  })

  it('asks the server to e-mail the password', async () => {
    const env = setup({ jar: noBooking, answer: () => page('<div class="alert alert-success">Password Sent Successfully.</div>') })
    expect(await siteForgotPassword('a@example.com', env)).toEqual({ ok: true, message: 'Password Sent Successfully.' })
    expect(env.calls[0]?.url).toBe('/login')
  })
})

describe('change password', () => {
  const signedIn = 'ASP.NET_SessionId=z; UDID=abc; loggedin=1'
  const input = { current: 'oldp', password: 'newp', confirm: 'newp' }

  it('posts the legacy fields and shows the server success message', async () => {
    const env = setup({ jar: signedIn, answer: () => page('<div class="alert alert-success">Password Successfully Changed.</div>') })
    expect(await changePassword(input, env)).toEqual({ ok: true, message: 'Password Successfully Changed.' })
    expect(env.calls[0]?.url).toBe('/my-account')
    expect(Object.fromEntries(env.calls[0]!.body)).toEqual({ strType: '1', strOldPassword: 'oldp', strNewPassword: 'newp' })
  })

  it('shows the server message for a wrong current password', async () => {
    const env = setup({ jar: signedIn, answer: () => danger('Invalid Old Password.') })
    expect(await changePassword(input, env)).toEqual({ ok: false, kind: 'rejected', message: 'Invalid Old Password.' })
  })

  it('reports a signed-out session without sending anything, or when the server redirects', async () => {
    const out = setup({ jar: 'ASP.NET_SessionId=z' })
    expect(await changePassword(input, out)).toMatchObject({ ok: false, kind: 'signed_out' })
    expect(out.calls).toHaveLength(0)
    expect(await changePassword(input, setup({ jar: signedIn }))).toMatchObject({ ok: false, kind: 'signed_out' })
  })

  it('sends nothing when the passwords do not match', async () => {
    const env = setup({ jar: signedIn })
    expect(await changePassword({ ...input, confirm: 'zzzz' }, env)).toMatchObject({ ok: false, kind: 'invalid' })
    expect(env.calls).toHaveLength(0)
  })
})
