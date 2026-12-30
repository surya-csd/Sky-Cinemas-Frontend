import { ApiError } from '../errors'
import { env } from '@/config/env'

/**
 * Recharging a SKY Movie Card through the existing site (MovieCardController: GetRechargePlans, ProceedRechargeCard; Views/MovieCard/recharge.cshtml).
 *
 * React decides nothing about money. The plans and the card balance are the server's own. "Make payment" asks the server to prepare the
 * recharge for the chosen plan and gateway; it answers with the address of its own KNET or credit-card request page, and the browser goes
 * there. Nothing is shown as paid: the gateway sends the visitor back to the old site's recharge confirmation page.
 */
export interface RechargePlans {
  /** The card balance as the server prints it, e.g. "20.00". */
  balance: string
  /** Recharge amounts in KWD, as the server lists them. */
  plans: string[]
}

export type RechargeMethod = 'knet' | 'credit'
const methodCode: Record<RechargeMethod, string> = { knet: '1', credit: '2' }

interface Options {
  signal?: AbortSignal
  fetcher?: typeof fetch
  /** Injected in tests; defaults to a real browser navigation. */
  navigate?: (url: string) => void
}

const unreachable = () => new ApiError('We could not reach SKY Cinemas. Check your connection.', null, 'network')

export function parsePlans(answer: unknown): RechargePlans | null {
  if (typeof answer !== 'string') return null
  const cut = answer.indexOf('*')
  if (cut < 0) return null
  try {
    const plans: unknown = JSON.parse(answer.slice(cut + 1))
    if (!Array.isArray(plans)) return null
    const clean = plans.map((plan) => String(plan).trim()).filter((plan) => /^\d+(\.\d+)?$/.test(plan))
    return { balance: answer.slice(0, cut).trim(), plans: clean }
  } catch {
    return null
  }
}

export async function loadRechargePlans(options: Options = {}): Promise<RechargePlans> {
  let response: Response
  try {
    response = await (options.fetcher ?? fetch)(`${env.mvcBaseUrl}/moviecard/GetRechargePlans`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      signal: options.signal,
    })
  } catch (error) {
    if (options.signal?.aborted) throw error
    throw unreachable()
  }
  const parsed = response.ok ? parsePlans(await response.json().catch(() => null)) : null
  if (!parsed || parsed.plans.length === 0) throw new ApiError('Recharge plans are not available right now. Please try again later.', response.status || null, 'mvc_error')
  return parsed
}

/** The address the server returned must be its own recharge request page. It is re-based onto this site, never followed blindly. */
export function rechargeTarget(answer: unknown): string | null {
  if (typeof answer !== 'string' || answer === '' || answer === '0') return null
  try {
    const url = new URL(answer, 'http://placeholder')
    if (!/^\/moviecard\/(knetrequest|cybersourcereq)$/i.test(url.pathname)) return null
    return `${env.mvcBaseUrl}${url.pathname}${url.search}`
  } catch {
    return null
  }
}

/** The legacy "MAKE PAYMENT" on the recharge page. On success the browser leaves for the gateway. */
export async function startRecharge(input: { amount: string; method: RechargeMethod; balance: string }, options: Options = {}): Promise<void> {
  let response: Response
  try {
    response = await (options.fetcher ?? fetch)(`${env.mvcBaseUrl}/moviecard/ProceedRechargeCard`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
      body: new URLSearchParams({ SelectedAmount: input.amount, SelectedPaymentMethod: methodCode[input.method], CurrentCardBalance: input.balance }),
      signal: options.signal,
    })
  } catch (error) {
    if (options.signal?.aborted) throw error
    throw unreachable()
  }
  const target = response.ok ? rechargeTarget(await response.json().catch(() => null)) : null
  if (!target) throw new ApiError('The recharge could not be started. Please try again in a little while.', response.status || null, 'mvc_error')
  ;(options.navigate ?? ((url: string) => window.location.assign(url)))(target)
}
