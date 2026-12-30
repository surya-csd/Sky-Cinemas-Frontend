import { ApiError } from '../errors'
import { env } from '@/config/env'
import { hasErrors, validateChangePassword, validateGuest, validateLogin, validateRegister } from './accountValidation'
import { mvcRoutes } from './endpoints'
import { submitMvcForm, type MvcResult } from './mvcClient'
import { bookingCookieValues, isBookingCookieFormat } from './sessionInit'

/**
 * Signing in, guest login, registration and "forgot password" during a held booking, through the legacy site's own endpoints.
 * Source: BookNowController.Login POST, RegisterController.Index POST, Common.GetUserData. Full write-up:
 * docs/LOGIN_REGISTRATION_GUEST_FLOW_ANALYSIS.md.
 *
 * Why this is safe to do with fetch. Every request uses redirect: 'manual', so the browser stores the cookies the server sets but never
 * follows the 301. That matters: /register answers 301 -> "/" and the home page CANCELS the held Vista order, so following it would
 * destroy the booking. Not following it keeps the hold.
 *
 * How the result is known. The server has no API: failure is a 200 page with the message in an .alert-danger box, success is a 301 whose
 * target the browser hides. So:
 *  - a 200 page is a failure, and its alert text is shown to the visitor as the server wrote it;
 *  - a redirect is a success ONLY if the server's own sign-in cookies (loggedin=1 and UDID, both set only after the server accepted the
 *    credentials) are present afterwards and were absent before. No success is ever assumed.
 * The next page (F&B or payment, chosen by the server's VIPStatus setting) is then reached by an ordinary GET of /book-now/login, which
 * the server redirects itself. React never chooses it and never touches payment.
 */
export interface AccountOptions {
  signal?: AbortSignal
  fetcher?: typeof fetch
  /** Injected in tests. Defaults to document.cookie. */
  readCookies?: () => string
}

export type AccountResult =
  | { ok: true; already?: boolean }
  | { ok: false; kind: 'invalid' | 'booking_expired' | 'rejected' | 'unexpected' | 'network' | 'timeout' | 'server'; message: string }

const jar = (options: AccountOptions) => (options.readCookies ?? (() => (typeof document === 'undefined' ? '' : document.cookie)))()

export function cookieValue(cookies: string, name: string): string | undefined {
  const part = cookies.split(';').map((item) => item.trim()).find((item) => item.startsWith(`${name}=`))
  return part?.slice(name.length + 1)
}

/** The server's sign-in cookies: loggedin=1 plus an UDID value. Only the server can issue them (UDID is encrypted with its key). */
export const isSignedIn = (cookies: string) => cookieValue(cookies, 'loggedin') === '1' && Boolean(cookieValue(cookies, 'UDID'))

const hasLiveBooking = (cookies: string) => {
  const values = bookingCookieValues(cookies)
  return values.length === 1 && Boolean(values[0]) && isBookingCookieFormat(values[0] as string)
}

/** The messages the legacy page prints, exactly as the server wrote them (Views/BookNow/Login.cshtml, Views/Register/Index.cshtml). */
export function parseServerMessage(html: string): { error?: string; success?: string } {
  if (!html) return {}
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const text = (selector: string) =>
    Array.from(doc.querySelectorAll(selector))
      .map((node) => (node.textContent ?? '').replace(/\bError:/g, '').replace(/\s+/g, ' ').trim())
      .find(Boolean)
  return { error: text('.alert-danger'), success: text('.alert-success') }
}

const bookingExpired: AccountResult = { ok: false, kind: 'booking_expired', message: 'Your booking session has expired. Please choose your showtime and seats again.' }

async function send(route: string, form: 'login' | 'register' | 'myAccount', fields: Record<string, string>, options: AccountOptions): Promise<{ result: MvcResult } | { failure: AccountResult }> {
  try {
    return { result: await submitMvcForm(route, form, fields, { signal: options.signal, fetcher: options.fetcher, redirect: 'manual', readBody: true }) }
  } catch (error) {
    if (!(error instanceof ApiError)) throw error
    if (error.code === 'network' || error.code === 'timeout') return { failure: { ok: false, kind: error.code, message: error.message } }
    return { failure: { ok: false, kind: 'server', message: error.message } }
  }
}

const isRedirect = (result: MvcResult) => result.opaqueRedirect === true || [301, 302, 303].includes(result.status)

/** A sign-in style POST (login, guest, register). Needs a live booking and no existing sign-in. */
async function signInPost(route: string, form: 'login' | 'register', fields: Record<string, string>, options: AccountOptions, needsBooking = true): Promise<AccountResult> {
  const before = jar(options)
  if (needsBooking && !hasLiveBooking(before)) return bookingExpired
  if (isSignedIn(before)) return { ok: true, already: true } // the server's own page would also skip straight on
  const sent = await send(route, form, fields, options)
  if ('failure' in sent) return sent.failure
  if (isRedirect(sent.result)) {
    if (isSignedIn(jar(options))) return { ok: true }
    return { ok: false, kind: 'unexpected', message: 'The server did not sign you in. Please try again.' }
  }
  const message = parseServerMessage(sent.result.html ?? '').error
  return { ok: false, kind: message ? 'rejected' : 'unexpected', message: message ?? 'We could not complete this. Please check your details and try again.' }
}

export interface Credentials {
  email: string
  password: string
}

export function loginRegistered(input: Credentials, options: AccountOptions = {}): Promise<AccountResult> {
  const errors = validateLogin(input)
  if (hasErrors(errors)) return Promise.resolve({ ok: false, kind: 'invalid', message: Object.values(errors)[0] ?? 'Check your details.' })
  return signInPost(mvcRoutes.login, 'login', { Name: '', EmailID: input.email.trim(), Mobile: '', Password: input.password.trim(), BtnFrom: 'Login', Register: '0' }, options)
}

export interface GuestDetails {
  name: string
  email: string
  mobile: string
}

/** The legacy "guest login": it creates a real SKY Cinemas account for the e-mail and sends the generated password to it. */
export function loginGuest(input: GuestDetails, options: AccountOptions = {}): Promise<AccountResult> {
  const errors = validateGuest(input)
  if (hasErrors(errors)) return Promise.resolve({ ok: false, kind: 'invalid', message: Object.values(errors)[0] ?? 'Check your details.' })
  return signInPost(mvcRoutes.login, 'login', { Name: input.name.trim(), EmailID: input.email.trim(), Mobile: input.mobile.trim(), Password: '', BtnFrom: 'Guest', Register: '1' }, options)
}

export interface Registration extends GuestDetails {
  password: string
  confirm: string
  terms: boolean
}

/** The site's account creation (/register), posted without following its redirect to the home page so the held order survives. */
export function registerAccount(input: Registration, options: AccountOptions = {}): Promise<AccountResult> {
  const errors = validateRegister(input)
  if (hasErrors(errors)) return Promise.resolve({ ok: false, kind: 'invalid', message: Object.values(errors)[0] ?? 'Check your details.' })
  return signInPost(
    mvcRoutes.register,
    'register',
    { Name: input.name.trim(), EmailID: input.email.trim(), Mobile: input.mobile.trim(), Password: '', CreatePwd: input.password.trim(), ConfirmPwd: input.confirm.trim(), BtnFrom: 'Guest', Register: '1' },
    options,
  )
}

export type ForgotResult = { ok: true; message: string } | { ok: false; kind: 'invalid' | 'rejected' | 'unexpected' | 'network' | 'timeout' | 'server'; message: string }

/** The legacy "Forgot Password": the server e-mails the account's current password to the address and says so. */
export async function requestPasswordEmail(email: string, options: AccountOptions = {}): Promise<ForgotResult> {
  const errors = validateLogin({ email, password: 'x' })
  if (errors.email) return { ok: false, kind: 'invalid', message: errors.email }
  const sent = await send(mvcRoutes.login, 'login', { Name: '', EmailID: email.trim(), Mobile: '', Password: '', BtnFrom: 'Forgot', Register: '0' }, options)
  if ('failure' in sent) return sent.failure as ForgotResult
  const message = parseServerMessage(sent.result.html ?? '')
  if (message.success) return { ok: true, message: message.success }
  return { ok: false, kind: message.error ? 'rejected' : 'unexpected', message: message.error ?? 'We could not complete this. Please try again.' }
}

/**
 * Sign in or create an account from the site's own pages, outside any booking (LoginController, RegisterController). Same safety rules
 * as above: the 301 to the home page is never followed, and success is only ever the server's own sign-in cookies.
 */
export function siteLogin(input: Credentials, options: AccountOptions = {}): Promise<AccountResult> {
  const errors = validateLogin(input)
  if (hasErrors(errors)) return Promise.resolve({ ok: false, kind: 'invalid', message: Object.values(errors)[0] ?? 'Check your details.' })
  return signInPost(mvcRoutes.siteLogin, 'login', { Name: '', EmailID: input.email.trim(), Mobile: '', Password: input.password.trim(), BtnFrom: 'Login', Register: '0' }, options, false)
}

export function siteRegister(input: Registration, options: AccountOptions = {}): Promise<AccountResult> {
  const errors = validateRegister(input)
  if (hasErrors(errors)) return Promise.resolve({ ok: false, kind: 'invalid', message: Object.values(errors)[0] ?? 'Check your details.' })
  return signInPost(
    mvcRoutes.register,
    'register',
    { Name: input.name.trim(), EmailID: input.email.trim(), Mobile: input.mobile.trim(), Password: '', CreatePwd: input.password.trim(), ConfirmPwd: input.confirm.trim(), BtnFrom: 'Guest', Register: '1' },
    options,
    false,
  )
}

/** The legacy "Forgot Password" on the site's own login page: the server e-mails the account's password to the address. */
export async function siteForgotPassword(email: string, options: AccountOptions = {}): Promise<ForgotResult> {
  const errors = validateLogin({ email, password: 'x' })
  if (errors.email) return { ok: false, kind: 'invalid', message: errors.email }
  const sent = await send(mvcRoutes.siteLogin, 'login', { Name: '', EmailID: email.trim(), Mobile: '', Password: '', BtnFrom: 'Forgot', Register: '0' }, options)
  if ('failure' in sent) return sent.failure as ForgotResult
  const message = parseServerMessage(sent.result.html ?? '')
  if (message.success) return { ok: true, message: message.success }
  return { ok: false, kind: message.error ? 'rejected' : 'unexpected', message: message.error ?? 'We could not send the e-mail right now. Please try again.' }
}

export type ChangePasswordResult =
  | { ok: true; message: string }
  | { ok: false; kind: 'invalid' | 'signed_out' | 'rejected' | 'unexpected' | 'network' | 'timeout' | 'server'; message: string }

/** The legacy "Change Password" (MyAccountController, strType 1). The server checks the old password; its message is shown as written. */
export async function changePassword(input: { current: string; password: string; confirm: string }, options: AccountOptions = {}): Promise<ChangePasswordResult> {
  const errors = validateChangePassword(input)
  if (hasErrors(errors)) return { ok: false, kind: 'invalid', message: Object.values(errors)[0] ?? 'Check your details.' }
  if (!isSignedIn(jar(options))) return { ok: false, kind: 'signed_out', message: 'Please sign in again to change your password.' }
  const sent = await send(mvcRoutes.myAccount, 'myAccount', { strType: '1', strOldPassword: input.current.trim(), strNewPassword: input.password.trim() }, options)
  if ('failure' in sent) return sent.failure as ChangePasswordResult
  // A redirect means the server did not see a signed-in user (it sends the visitor to /login).
  if (isRedirect(sent.result)) return { ok: false, kind: 'signed_out', message: 'Your session has ended. Please sign in again.' }
  const message = parseServerMessage(sent.result.html ?? '')
  if (message.success) return { ok: true, message: message.success }
  return { ok: false, kind: message.error ? 'rejected' : 'unexpected', message: message.error ?? 'We could not change your password right now. Please try again.' }
}

/** Signs out through the site's own logout page (it expires the sign-in cookies); the redirect is not followed. */
export async function siteLogout(options: AccountOptions = {}): Promise<boolean> {
  try {
    await (options.fetcher ?? fetch)(`${env.mvcBaseUrl}/login/logoutnew/`, { credentials: 'include', redirect: 'manual', signal: options.signal })
  } catch {
    // fall through: the cookie check below decides
  }
  if (typeof document !== 'undefined' && isSignedIn(jar(options))) {
    // The server's cookies are not HttpOnly, so expire them here too if its answer did not.
    for (const name of ['UDID', 'loggedin']) document.cookie = `${name}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT`
  }
  return !isSignedIn(jar(options))
}

/** Where the server continues the booking after a sign-in: it redirects this GET itself (F&B or payment). */
export const continueBookingUrl = () => `${env.mvcBaseUrl}${mvcRoutes.login}`

export type NextStep = { kind: 'payment' } | { kind: 'mvc'; url: string }

/**
 * After the server signed the customer in, asks it where the booking continues: a GET of /book-now/login that the server redirects itself
 * (F&B or payment, by its VIPStatus setting). When it lands on the payment page the React payment page takes over; any other page is
 * opened as the legacy site (the browser navigates there). If the answer cannot be read (another origin), the legacy page is opened.
 */
export async function resolveNextStep(options: { fetcher?: typeof fetch; signal?: AbortSignal } = {}): Promise<NextStep> {
  const fallback: NextStep = { kind: 'mvc', url: continueBookingUrl() }
  try {
    const response = await (options.fetcher ?? fetch)(continueBookingUrl(), { credentials: 'include', redirect: 'follow', signal: options.signal })
    const path = new URL(response.url || mvcRoutes.login, 'http://placeholder').pathname.replace(/\/$/, '')
    if (response.ok && path === mvcRoutes.payment) return { kind: 'payment' }
    return response.ok && response.url ? { kind: 'mvc', url: response.url } : fallback
  } catch {
    return fallback
  }
}
