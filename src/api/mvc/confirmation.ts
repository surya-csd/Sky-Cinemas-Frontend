import { env } from '@/config/env'
import { ApiError } from '../errors'
import { isFailureId, readHeader } from './paymentResult'

/**
 * The legacy "booking confirmed" page (confirmationController.Index, Views/Confirmation/Index.cshtml), read and shown in the React design.
 * The server decides everything: it shows the page only when the payment gateway AND Vista both report success for the encrypted booking
 * id, otherwise it redirects to the home page. React therefore never claims a booking is confirmed unless this page came back with a
 * confirmation block. It is a read-only GET by id.
 */
export interface ConfirmedBooking {
  bookingId: string
  qrUrl: string
  posterUrl: string
  title: string
  info: string[]
  /** Date, session, seat type, experience and seats, as the server printed them. */
  facts: { label: string; value: string }[]
  ticketType: string
  quantity: string
  cost: string
  food: { name: string; price: string }[]
  grandTotal: string
  payment: { label: string; value: string }[]
  contactNote: string
}

const clean = (value: string | null | undefined) => (value ?? '').replace(/\s+/g, ' ').trim()

const absolute = (src: string) => {
  const value = clean(src)
  if (!value || /^(https?:)?\/\//i.test(value) || value.startsWith('data:')) return value
  return `${env.siteOrigin}/${value.replace(/^~?\/+/, '')}`.replace(/([^:]\/)\/+/g, '$1')
}

/** Text of a heading without the small label span inside it. */
const ownText = (heading: Element | null) => {
  if (!heading) return { text: '', label: '' }
  const label = clean(heading.querySelector('span')?.textContent)
  const clone = heading.cloneNode(true) as Element
  clone.querySelectorAll('span, sup').forEach((node) => (node.tagName === 'SUP' ? undefined : node.remove()))
  return { text: clean(clone.textContent), label }
}

export function parseConfirmationHtml(html: string): ConfirmedBooking | null {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  if (!doc.querySelector('.confirmation-block')) return null
  const heading = doc.querySelector('.confirmation-info-block .right-block h2')
  const bookingId = /booking id\s*([A-Za-z0-9-]+)/i.exec(clean(heading?.textContent))?.[1] ?? ''
  if (!bookingId) return null

  const facts = Array.from(doc.querySelectorAll('.confr-details-list li h3'))
    .map((h3) => {
      const { text, label } = ownText(h3)
      return { label: label.replace(/^./, (c) => c.toUpperCase()), value: text }
    })
    .filter((row) => row.label && row.value)

  const ticket = Array.from(doc.querySelectorAll('.ticket-info-block ul li h3')).map(ownText)
  const byLabel = (label: string) => ticket.find((row) => row.label.toLowerCase() === label)?.text ?? ''

  const food = Array.from(doc.querySelectorAll('.fab-details ul li')).map((item) => ({
    name: clean(item.querySelector('.left-block h3')?.textContent),
    price: clean(item.querySelector('.right-block h3 span')?.textContent),
  }))

  const payment = Array.from(doc.querySelectorAll('.payment-list li h3'))
    .map((h3) => ({ label: clean(h3.querySelector('.left-cont')?.textContent), value: clean(h3.querySelector('.right-cont')?.textContent) }))
    .filter((row) => row.label && row.value && row.value !== '0')

  return {
    bookingId,
    qrUrl: absolute(heading?.querySelector('img')?.getAttribute('src') ?? ''),
    posterUrl: absolute(doc.querySelector('.confirmation-info-block .left-block img')?.getAttribute('src') ?? ''),
    title: clean(doc.querySelector('.confirmation-info-block .right-block h3')?.textContent),
    info: Array.from(doc.querySelectorAll('.movie-info li')).map((li) => clean(li.textContent)).filter(Boolean),
    facts,
    ticketType: byLabel('type of ticket'),
    quantity: byLabel('qty'),
    cost: byLabel('cost'),
    food,
    grandTotal: clean(doc.querySelector('.confr-total-block h2 span')?.textContent),
    payment,
    contactNote: clean(doc.querySelector('.payment-block h4')?.textContent),
  }
}

/** Null when the server does not confirm this booking (it then redirects to its home page). */
export async function loadConfirmation(id: string, options: { fetcher?: typeof fetch; signal?: AbortSignal } = {}): Promise<ConfirmedBooking | null> {
  if (!isFailureId(id)) return null
  try {
    const response = await (options.fetcher ?? fetch)(`${env.mvcBaseUrl}/confirmation?id=${encodeURIComponent(id)}`, { credentials: 'include', headers: readHeader, signal: options.signal })
    return response.ok ? parseConfirmationHtml(await response.text()) : null
  } catch (error) {
    if (options.signal?.aborted) throw error
    throw new ApiError('We could not reach SKY Cinemas. Check your connection.', null, 'network')
  }
}
