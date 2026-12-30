import { isAxiosError } from 'axios'
import type { ProblemDetails } from './types'

export class ApiError extends Error {
  readonly status: number | null
  readonly code: string | null

  constructor(message: string, status: number | null, code: string | null = null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }

  /** Network faults and server errors may pass on retry; client errors and missing configuration will not. */
  get isRetryable() {
    if (this.code === 'integration_not_configured') return false
    return this.status === null || this.status >= 500
  }
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error
  if (!isAxiosError<ProblemDetails>(error)) return new ApiError('Something went wrong. Please try again.', null)

  const status = error.response?.status ?? null
  if (status === null) {
    return error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT'
      ? new ApiError('SKY Cinemas is taking too long to answer. Please try again.', null, 'timeout')
      : new ApiError('We could not reach SKY Cinemas. Check your connection.', null, 'network')
  }

  // The legacy service answers failures with a plain-text stack trace. It is never shown to customers.
  const problem = typeof error.response?.data === 'object' ? error.response.data : undefined
  const fallback =
    status === 429
      ? 'Too many requests. Please wait a moment.'
      : status >= 500
        ? 'The cinema service had a problem. Please try again shortly.'
        : status === 404
          ? 'This page of the cinema service was not found.'
          : 'Something went wrong. Please try again.'
  return new ApiError(problem?.title || fallback, status, problem?.code ?? null)
}
