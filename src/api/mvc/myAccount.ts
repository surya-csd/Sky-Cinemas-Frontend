import { ApiError } from '../errors'
import { env } from '@/config/env'
import { isSignedIn, parseServerMessage, type AccountOptions } from './account'
import { mvcRoutes } from './endpoints'
import { submitMvcForm } from './mvcClient'

/**
 * The signed-in member's pages of the legacy site (MyAccountController, Views/My_Account/Index.cshtml), read and shown in the React design.
 * One GET of /my-account carries everything: the profile, the booking history and the SKY Movie Card. React only reads and displays it.
 * Changes go through the same form the old page posts (strType 2 = profile, 4 = card); the server validates and answers.
 */
export interface AccountProfile {
  firstName: string
  lastName: string
  email: string
  mobile: string
  address1: string
  address2: string
}

export interface AccountBooking {
  id: string
  infoId: string
  movie: string
  showTime: string
  bookedAt: string
  quantity: string
  seats: string
  amount: string
  payment: string
  cancelled: boolean
}

export interface AccountCard {
  number: string
  balance: string
  loyaltyPoints: string
  freeTickets: string
}

export interface MyAccount {
  name: string
  email: string
  mobile: string
  walletPoints: string
  profile: AccountProfile
  bookings: AccountBooking[]
  /** null when no Movie Card is linked yet. */
  card: AccountCard | null
}

const clean = (value: string | null | undefined) => (value ?? '').replace(/\s+/g, ' ').trim()
/** The legacy server stores "NA" for empty optional fields. */
const blankNa = (value: string) => (value === 'NA' ? '' : value)

export function parseAccountHtml(html: string): MyAccount | null {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const head = doc.querySelector('.myact-hr-shadow')
  if (!head) return null
  const field = (label: string) => {
    const paragraph = Array.from(head.querySelectorAll('p')).find((p) => clean(p.querySelector('span')?.textContent).toLowerCase().startsWith(label))
    if (!paragraph) return ''
    const own = clean(paragraph.querySelector('span')?.textContent)
    return clean(paragraph.textContent).slice(own.length).trim()
  }
  const input = (id: string) => blankNa(clean(doc.getElementById(id)?.getAttribute('value')))

  const bookings: AccountBooking[] = []
  doc.querySelectorAll('ul.my-account-table-cont > li').forEach((row) => {
    const cells = Array.from(row.querySelectorAll('.td1, .td2, .td3')).map((cell) => clean(cell.textContent))
    if (cells.length < 8) return // the header row
    const info = /resendSMSHistory\((\d+)\)/.exec(row.innerHTML)?.[1] ?? ''
    bookings.push({
      id: cells[1] ?? '',
      infoId: info,
      movie: cells[0] ?? '',
      showTime: cells[2] ?? '',
      bookedAt: cells[3] ?? '',
      quantity: cells[4] ?? '',
      seats: cells[5] ?? '',
      amount: cells[6] ?? '',
      payment: cells[7] ?? '',
      cancelled: clean(row.textContent).includes('Cancelled'),
    })
  })

  const cardTab = doc.getElementById('tab_e')
  const figures = cardTab && !cardTab.querySelector('#txtPrepaidCardNumber') ? Array.from(cardTab.querySelectorAll('strong')).map((node) => clean(node.textContent)) : []
  const card: AccountCard | null = figures[0]
    ? { number: figures[0], balance: figures[1] ?? '', loyaltyPoints: figures[2] ?? '', freeTickets: figures[3] ?? '' }
    : null

  const profile = { firstName: input('txtfirstname'), lastName: input('txtlastname'), email: input('txtemail'), mobile: input('txtmobile'), address1: input('txtadd1'), address2: input('txtadd2') }
  // The page's heading carries only the first name; the profile form has both, so the full name (and its initials) come from there.
  const fullName = [profile.firstName, profile.lastName].map((part) => part.trim()).filter(Boolean).join(' ')
  return {
    name: fullName || clean(head.querySelector('h2')?.textContent),
    email: field('email'),
    mobile: field('mobile'),
    walletPoints: field('wallet'),
    profile,
    bookings,
    card,
  }
}

export async function loadMyAccount(options: AccountOptions = {}): Promise<MyAccount> {
  const fetcher = options.fetcher ?? fetch
  let response: Response
  try {
    response = await fetcher(`${env.mvcBaseUrl}${mvcRoutes.myAccount}`, { credentials: 'include', redirect: 'follow', signal: options.signal })
  } catch (error) {
    if (options.signal?.aborted) throw error
    throw new ApiError('We could not reach SKY Cinemas. Check your connection.', null, 'network')
  }
  const finalPath = new URL(response.url || mvcRoutes.myAccount, 'http://placeholder').pathname.toLowerCase()
  // Signed out (or an expired cookie): the server sends the visitor to its login page.
  if (response.redirected && finalPath.startsWith('/login')) throw new ApiError('Please sign in to see your account.', 401, 'unauthorized')
  const parsed = response.ok ? parseAccountHtml(await response.text()) : null
  if (!parsed) throw new ApiError('We could not load your account right now. Please try again.', response.status || null, 'mvc_error')
  return parsed
}

export type ChangeResult = { ok: true; message: string } | { ok: false; kind: 'invalid' | 'signed_out' | 'rejected' | 'unexpected' | 'network' | 'timeout' | 'server'; message: string }

async function postAccount(fields: Record<string, string>, options: AccountOptions): Promise<{ html: string } | ChangeResult> {
  const cookies = options.readCookies ? options.readCookies() : typeof document === 'undefined' ? '' : document.cookie
  if (!isSignedIn(cookies)) return { ok: false, kind: 'signed_out', message: 'Please sign in again.' }
  try {
    const result = await submitMvcForm(mvcRoutes.myAccount, 'myAccount', fields, { signal: options.signal, fetcher: options.fetcher, redirect: 'manual', readBody: true })
    if (result.opaqueRedirect === true || [301, 302, 303].includes(result.status)) return { ok: false, kind: 'signed_out', message: 'Your session has ended. Please sign in again.' }
    return { html: result.html ?? '' }
  } catch (error) {
    if (!(error instanceof ApiError)) throw error
    return { ok: false, kind: error.code === 'network' || error.code === 'timeout' ? error.code : 'server', message: error.message }
  }
}

const digitsOnly = (value: string) => /^\d+$/.test(value.trim())

/** The legacy "Edit Profile" (strType 2). Empty optional fields are sent as "NA", as the old page does. */
export async function updateProfile(input: { firstName: string; lastName: string; mobile: string; address1: string; address2: string }, options: AccountOptions = {}): Promise<ChangeResult> {
  if (input.firstName.trim() === '') return { ok: false, kind: 'invalid', message: 'Please enter your first name.' }
  if (input.mobile.trim() === '') return { ok: false, kind: 'invalid', message: 'Please enter your mobile number.' }
  if (!digitsOnly(input.mobile) || input.mobile.trim().length > 10) return { ok: false, kind: 'invalid', message: 'Please enter a valid mobile number (digits only).' }
  const sent = await postAccount(
    { strType: '2', strFirstName: input.firstName.trim(), strLastName: input.lastName.trim() || 'NA', strMobile: input.mobile.trim(), strAddress1: input.address1.trim() || 'NA', strAddress2: input.address2.trim() || 'NA' },
    options,
  )
  if ('ok' in sent) return sent
  const message = parseServerMessage(sent.html)
  if (message.success) return { ok: true, message: message.success }
  return { ok: false, kind: message.error ? 'rejected' : 'unexpected', message: message.error ?? 'We could not update your profile right now. Please try again.' }
}

/** The legacy "SKY Movie Card" save (strType 4). The server checks the number with the loyalty system. */
export async function linkMovieCard(number: string, options: AccountOptions = {}): Promise<ChangeResult> {
  const value = number.replace(/\s+/g, '')
  if (value === '') return { ok: false, kind: 'invalid', message: 'Please enter your SKY Movie Card number.' }
  if (!digitsOnly(value) || value.length > 16) return { ok: false, kind: 'invalid', message: 'Please enter a valid card number (digits only, up to 16).' }
  const sent = await postAccount({ strType: '4', strPrepaidCardNumber: value }, options)
  if ('ok' in sent) return sent
  const note = clean(new DOMParser().parseFromString(sent.html, 'text/html').getElementById('sp_ErrorPrepaid')?.textContent)
  if (note === 'Sky Movie Card Number Saved Successfully') return { ok: true, message: 'Your SKY Movie Card is linked.' }
  return { ok: false, kind: note ? 'rejected' : 'unexpected', message: note || 'We could not link the card right now. Please try again.' }
}

/** The legacy "Resend SMS" / "Resend Mail" buttons: the server sends the booking confirmation again and answers "Y" or "N". */
export async function resendConfirmation(kind: 'sms' | 'mail', infoId: string, options: AccountOptions = {}): Promise<boolean> {
  try {
    const response = await (options.fetcher ?? fetch)(`${env.mvcBaseUrl}/my-account/${kind === 'sms' ? 'resendSMSHistory' : 'resendMailHistory'}`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ bookingInfoID: Number(infoId) }),
      signal: options.signal,
    })
    return response.ok && (await response.json()) === 'Y'
  } catch {
    return false
  }
}
