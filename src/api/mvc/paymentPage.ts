import { ApiError } from '../errors'
import { env } from '@/config/env'
import { mvcRoutes } from './endpoints'
import { handoffToMvc } from './handoff'
import { classifyMvcResult, submitMvcForm } from './mvcClient'
import { markBookingReturnToTest } from './paymentResult'

/**
 * The legacy payment page, read and shown in the React design. Source: BookNowController.Payment (GET/POST) and Views/BookNow/Payment.cshtml.
 *
 * React never decides anything here. The server renders the page from its own booking record (SQL amounts, Vista seats, its own timer);
 * this module only READS that page (a GET with no side effects) and picks out the values to display. The pay and cancel buttons post the
 * same form the legacy page posts (strPayment 1 = KNET, 2 = credit card, 0 = cancel), and the server answers with its own redirect to the
 * gateway. No amount is ever sent from React or calculated here, and nothing is shown as paid.
 */
export interface LivePayment {
  movie: string
  rating: string
  posterUrl: string
  date: string
  time: string
  category: string
  quantity: string
  seats: string
  /** Ticket amount as the server printed it, e.g. "3.50". */
  amount: string
  food: { name: string; quantity: string; price: string }[]
  foodTotal: string
  /** Tickets plus food, as the server printed it. */
  grandTotal: string
  secondsLeft: number
  /** Which online methods the server page offers. */
  methods: { knet: boolean; credit: boolean; prepaid: boolean }
  /** The server page is in wallet-only mode: the other methods are hidden there. */
  walletOnly: boolean
  hasWallet: boolean
}

const text = (node: Element | null | undefined) => (node?.textContent ?? '').replace(/\s+/g, ' ').trim()
const kwd = (value: string) => value.replace(/\s*KWD\s*$/i, '').trim()

/** Reads the payment page HTML. Returns null when it is not the payment page (for example a session-expired page). */
export function parsePaymentHtml(html: string): LivePayment | null {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  if (!doc.querySelector('#frm_payment') || !doc.querySelector('.booking-details')) return null
  const detail = (label: string) => {
    const item = Array.from(doc.querySelectorAll('.booking-details li')).find((li) => text(li.querySelector('.bc-detail')).toLowerCase() === label)
    return text(item?.querySelector('.colontxt'))
  }
  const title = doc.querySelector('.booking-conf-lt h3') ?? doc.querySelector('h3.moviehd')
  const rating = text(title?.querySelector('.pg'))
  const movie = text(title).replace(rating, '').trim()
  const field = (id: string) => (doc.getElementById(id) as HTMLInputElement | null)?.getAttribute('value') ?? ''
  const food = Array.from(doc.querySelectorAll('.total-fab-price li')).map((li) => ({
    name: text(li.querySelector('.col1')),
    quantity: text(li.querySelector('.col2')).replace(/\s*Nos$/i, ''),
    price: kwd(text(li.querySelector('.col3'))),
  }))
  const radio = (id: string) => doc.getElementById(id) !== null
  const options = doc.getElementById('paymentoption') as HTMLElement | null
  const poster = doc.querySelector('figure.imgmrs img')?.getAttribute('src') ?? ''
  return {
    movie,
    rating,
    posterUrl: /^(https?:)?\/|^\//.test(poster) ? poster : '',
    date: detail('date'),
    time: detail('time'),
    category: detail('category'),
    quantity: detail('quantity'),
    seats: detail('seats'),
    amount: kwd(text(doc.querySelector('.pay-total .right-block h4'))),
    food,
    foodTotal: kwd(text(doc.querySelector('.fab-items-list .fab-total-price .right-block h4'))),
    grandTotal: kwd(text(doc.querySelector('.grand-total-block h2 span'))),
    secondsLeft: Math.max(0, Number.parseInt(field('strTimer'), 10) || 0),
    methods: { knet: radio('KNET'), credit: radio('CREDIT'), prepaid: radio('PREPAID') },
    walletOnly: /display:\s*none/i.test(options?.getAttribute('style') ?? ''),
    hasWallet: radio('walletpts') || radio('partpayment'),
  }
}

export interface PaymentOptions {
  signal?: AbortSignal
  fetcher?: typeof fetch
}

/** GET of the server's payment page. Read-only. A page that is not the payment page means the booking is gone or not signed in. */
export async function loadLivePayment(options: PaymentOptions = {}): Promise<LivePayment> {
  const fetcher = options.fetcher ?? fetch
  let response: Response
  try {
    response = await fetcher(`${env.mvcBaseUrl}${mvcRoutes.payment}`, { credentials: 'include', redirect: 'follow', signal: options.signal })
  } catch (error) {
    if (options.signal?.aborted) throw error
    throw new ApiError('We could not reach SKY Cinemas. Check your connection.', null, 'network')
  }
  const finalPath = new URL(response.url || mvcRoutes.payment, 'http://placeholder').pathname
  const failure = classifyMvcResult({ status: response.status, finalPath, redirected: response.redirected })
  if (failure) throw failure
  const payment = response.ok ? parsePaymentHtml(await response.text()) : null
  if (!payment) throw new ApiError('Your booking session has expired. Please choose your showtime and seats again.', response.status, 'session_expired')
  return payment
}

export type PayMethod = 'knet' | 'credit'
const methodCode: Record<PayMethod, string> = { knet: '1', credit: '2' }

/** The legacy "MAKE PAYMENT": a real form POST. The server redirects the browser to the KNET or CyberSource page, which React never sees. */
export function startPayment(method: PayMethod, secondsLeft: number) {
  markBookingReturnToTest()
  handoffToMvc(mvcRoutes.payment, 'payment', { strPayment: methodCode[method], strTimer: String(secondsLeft), strMemberCardNumber: '' })
}

/**
 * The legacy "CANCEL" and the timer-expiry cancel: strPayment 0 makes the server cancel the Vista order and answer with a redirect to the
 * home page. The redirect is NOT followed (the home page would only run its own cancel again). Success is then proved by asking the server
 * for the payment page: when the booking is gone it no longer serves it.
 */
export async function cancelLivePayment(options: PaymentOptions = {}): Promise<{ cancelled: boolean }> {
  await submitMvcForm(mvcRoutes.payment, 'payment', { strPayment: '0', strTimer: '0', strMemberCardNumber: '' }, { redirect: 'manual', fetcher: options.fetcher, signal: options.signal })
  try {
    await loadLivePayment(options)
    return { cancelled: false }
  } catch (error) {
    if (error instanceof ApiError && (error.code === 'session_expired' || error.code === 'mvc_error')) return { cancelled: true }
    throw error
  }
}
