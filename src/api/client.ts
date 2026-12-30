import axios from 'axios'
import { env } from '@/config/env'
import { ApiError, toApiError } from './errors'

// Kept so the query client can still register one; no operation can currently return 401
// because the legacy service has no authentication (see docs/LIVE_API_ENDPOINT_MAPPING.md).
let onUnauthorized: () => void = () => {}
export function setUnauthorizedHandler(handler: () => void) {
  onUnauthorized = handler
}

/**
 * The only HTTP client. It talks straight to the live ASMX service from the browser.
 * The service answers CORS with `Access-Control-Allow-Origin: *`, which browsers refuse to combine
 * with cookies, so credentials are never sent. A form-encoded POST is a "simple" request (no preflight).
 */
export const wsClient = axios.create({
  baseURL: env.wsBaseUrl,
  timeout: 20_000,
  withCredentials: false,
  responseType: 'text',
  transformResponse: (data: unknown) => data,
})

wsClient.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    const apiError = toApiError(error)
    if (apiError.status === 401) onUnauthorized()
    return Promise.reject(apiError)
  },
)

/** Calls one read-only ASMX operation and returns the root element of its XML answer. */
export async function wsCall(operation: string, params: Record<string, string>, signal?: AbortSignal, service?: string): Promise<Element> {
  // A full URL replaces the base URL, so a sibling .asmx in the same application can be called with the same client.
  const response = await wsClient.post<string>(service ? `${service}/${operation}` : `/${operation}`, new URLSearchParams(params), { signal, baseURL: service ? '' : undefined })
  const document = new DOMParser().parseFromString(response.data, 'text/xml')
  if (document.getElementsByTagName('parsererror').length > 0) {
    throw new ApiError('The cinema service returned an unreadable answer.', null, 'bad_response')
  }
  return document.documentElement
}
