import { env } from '@/config/env'
import { ApiError } from '../errors'
import { mvcRoutes } from './endpoints'
import { submitMvcForm } from './mvcClient'

/**
 * The legacy "Contact Us" (Contact_UsController, Views/Contact_Us/Index.cshtml, js/PageFn/contactus.js):
 *  1. The page shows /captcha.ashx. Drawing it stores the 5 digits in the visitor's ASP.NET session.
 *  2. POST /contact-us with strName, strEmail, strMobile, strSubject, strMessage, strCaptcha.
 *  3. The server compares the captcha, saves the message to SQL, e-mails info@skycinemaskw.com, and re-renders the page with a script that
 *     writes the result into #sp_Error: "Thanks for contacting. We will reach you shortly." or "Invalid security code".
 *     Any other case (a blank field, a database or mail error that the controller swallows) leaves no message.
 * The Services enquiry has no server side of its own on the old site, so it is sent through this same endpoint.
 * Success is claimed only when the server printed its thank-you text.
 */
export interface ContactInput {
  name: string
  email: string
  mobile: string
  subject: string
  message: string
  captcha: string
}

export type ContactErrors = Partial<Record<keyof ContactInput, string>>

const emailPattern = /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,})+$/

export function validateContact(input: ContactInput): ContactErrors {
  const errors: ContactErrors = {}
  if (!input.name.trim()) errors.name = 'Enter your name.'
  if (!input.email.trim()) errors.email = 'Enter your e-mail address.'
  else if (!emailPattern.test(input.email.trim())) errors.email = 'Enter a valid e-mail address.'
  if (!input.mobile.trim()) errors.mobile = 'Enter your mobile number.'
  else if (!/^\d{6,10}$/.test(input.mobile.trim())) errors.mobile = 'Use digits only (up to 10).'
  if (!input.subject.trim()) errors.subject = 'Enter a subject.'
  if (!input.message.trim()) errors.message = 'Enter your message.'
  if (!input.captcha.trim()) errors.captcha = 'Enter the security code shown.'
  return errors
}

export type ContactResult = { ok: true; message: string } | { ok: false; kind: 'invalid_captcha' | 'failed' | 'network'; message: string }

/** Reads the text the legacy page writes into #sp_Error. */
export function parseContactReply(html: string): string {
  const match = /\$\(\s*["']#sp_Error["']\s*\)\s*\.text\(\s*'([^']*)'\s*\)/.exec(html)
  return (match?.[1] ?? '').replace(/&#39;|&amp;#39;/g, "'").trim()
}

/** A fresh security-check picture address (the query only defeats the browser cache; the server ignores it). */
export const captchaSrc = (nonce: number) => `${env.mvcBaseUrl}${mvcRoutes.captcha}?t=${nonce}`

export async function sendContact(input: ContactInput, options: { signal?: AbortSignal; fetcher?: typeof fetch } = {}): Promise<ContactResult> {
  const errors = validateContact(input)
  const first = Object.values(errors)[0]
  if (first) return { ok: false, kind: 'failed', message: first }
  try {
    const result = await submitMvcForm(
      mvcRoutes.contactUs,
      'contact',
      { strName: input.name.trim(), strEmail: input.email.trim(), strMobile: input.mobile.trim(), strSubject: input.subject.trim(), strMessage: input.message.trim(), strCaptcha: input.captcha.trim() },
      { signal: options.signal, fetcher: options.fetcher, readBody: true },
    )
    const note = parseContactReply(result.html ?? '')
    if (/thanks for contacting/i.test(note)) return { ok: true, message: note }
    if (/invalid security code/i.test(note)) return { ok: false, kind: 'invalid_captcha', message: 'The security code is not correct. Please try the new code.' }
    return { ok: false, kind: 'failed', message: 'We could not send your message. Please check your details and try again.' }
  } catch (error) {
    if (!(error instanceof ApiError)) throw error
    return { ok: false, kind: error.code === 'network' || error.code === 'timeout' ? 'network' : 'failed', message: error.message }
  }
}
