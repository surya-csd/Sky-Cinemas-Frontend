import { env } from '@/config/env'
import { ApiError } from '../errors'
import { mvcFailurePaths, mvcFields, type MvcForm, type MvcRoute } from './endpoints'

export type MvcFields = Record<string, string>

/**
 * Form-encodes only the fields the MVC model is known to accept. Anything else is dropped,
 * so a stray value (a price, a token) can never ride along by accident.
 */
export function encodeMvcForm(form: MvcForm, fields: MvcFields): URLSearchParams {
  const allowed: readonly string[] = mvcFields[form]
  const body = new URLSearchParams()
  for (const [name, value] of Object.entries(fields)) {
    if (allowed.includes(name)) body.set(name, String(value))
  }
  return body
}

export interface MvcResult {
  status: number
  /** Where the request ended up after redirects, as a path. */
  finalPath: string
  redirected: boolean
  /** True when the redirect was deliberately not followed (redirect: 'manual'); the browser then hides its status and target. */
  opaqueRedirect?: boolean
  /** The final page, only when the caller asked for it with `readBody`. */
  html?: string
}

/** Turns where a request ended up into a typed error, or null when the MVC site accepted it. */
export function classifyMvcResult(result: MvcResult): ApiError | null {
  if (result.finalPath.startsWith(mvcFailurePaths.sessionExpired)) {
    return new ApiError('Your booking session has expired. Please choose your showtime again.', result.status, 'session_expired')
  }
  if (result.redirected && result.finalPath.replace(/\/$/, '') === mvcFailurePaths.error) {
    return new ApiError('SKY Cinemas could not continue this booking. Please try again.', result.status, 'mvc_error')
  }
  if (result.status >= 500) return new ApiError('The booking service had a problem. Please try again shortly.', result.status, 'mvc_error')
  if (result.status >= 400) return new ApiError('This booking step was not found.', result.status, 'mvc_error')
  return null
}

interface Options {
  signal?: AbortSignal
  timeoutMs?: number
  /** Return the HTML of the page the request ended on. Used to read the legacy seat page, never to inject it. */
  readBody?: boolean
  /** "manual" stores the cookies of a redirect answer without following it, so the page it points at is never requested. */
  redirect?: 'follow' | 'manual'
  /** Injected in tests. */
  fetcher?: typeof fetch
}

/**
 * Posts a form to an existing MVC route. The session cookie is HttpOnly, so the browser sends it and this code never sees it.
 * The response body is deliberately not returned: the MVC pages are server-rendered HTML and are navigated to, not injected.
 */
export async function submitMvcForm(route: MvcRoute, form: MvcForm, fields: MvcFields, options: Options = {}): Promise<MvcResult> {
  const { signal, timeoutMs = 20_000, fetcher = fetch } = options
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(new DOMException('timeout', 'TimeoutError')), timeoutMs)
  const onAbort = () => controller.abort(signal?.reason)
  signal?.addEventListener('abort', onAbort)

  try {
    const response = await fetcher(`${env.mvcBaseUrl}${route}`, {
      method: 'POST',
      body: encodeMvcForm(form, fields),
      credentials: 'include',
      redirect: options.redirect ?? 'follow',
      signal: controller.signal,
    })
    const result: MvcResult = {
      status: response.status,
      finalPath: new URL(response.url || route, 'http://placeholder').pathname,
      redirected: response.redirected,
      opaqueRedirect: response.type === 'opaqueredirect',
    }
    const failure = classifyMvcResult(result)
    if (failure) throw failure
    if (options.readBody) result.html = result.opaqueRedirect ? '' : await response.text()
    return result
  } catch (error) {
    if (error instanceof ApiError) throw error
    if (controller.signal.aborted && controller.signal.reason instanceof DOMException && controller.signal.reason.name === 'TimeoutError') {
      throw new ApiError('SKY Cinemas is taking too long to answer. Please try again.', null, 'timeout')
    }
    if (signal?.aborted) throw error
    throw new ApiError('We could not reach SKY Cinemas. Check your connection.', null, 'network')
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', onAbort)
  }
}
