import { AxiosError, type AxiosResponse } from 'axios'
import { describe, expect, it } from 'vitest'
import { toApiError } from './errors'

const failure = (status: number, data: unknown) =>
  new AxiosError('x', undefined, undefined, undefined, { status, data } as AxiosResponse)

describe('toApiError', () => {
  it('reads problem details and does not retry missing configuration', () => {
    const error = toApiError(failure(503, { title: 'Not available', code: 'integration_not_configured' }))
    expect(error.message).toBe('Not available')
    expect(error.isRetryable).toBe(false)
  })

  it('retries server and network faults, not client errors', () => {
    expect(toApiError(failure(500, {})).isRetryable).toBe(true)
    expect(toApiError(new AxiosError('offline')).isRetryable).toBe(true)
    expect(toApiError(failure(404, {})).isRetryable).toBe(false)
  })
})

describe('toApiError for the legacy ASMX service', () => {
  it('explains timeouts and network faults differently', () => {
    expect(toApiError(new AxiosError('t', 'ECONNABORTED')).code).toBe('timeout')
    expect(toApiError(new AxiosError('offline', 'ERR_NETWORK')).code).toBe('network')
  })

  it('never shows the service stack trace', () => {
    const error = toApiError(failure(500, 'System.Net.WebException: The request failed ... at KioskWebsrv.DataServiceJson'))
    expect(error.message).toBe('The cinema service had a problem. Please try again shortly.')
  })
})
