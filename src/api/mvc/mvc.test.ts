// MOCKED tests: no request reaches the real MVC site, a booking, or a payment gateway.
import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '../errors'
import { mvcRoutes } from './endpoints'
import { buildHandoffForm } from './handoff'
import { classifyMvcResult, encodeMvcForm, submitMvcForm } from './mvcClient'

const reply = (status: number, url: string, redirected = false) => ({ status, url, redirected }) as Response

describe('encodeMvcForm', () => {
  it('keeps only fields the model accepts and form-encodes them', () => {
    const body = encodeMvcForm('selectCategory', { strBookingSession: '113264', strBookingQty: '2', strPrice: '1', token: 'x' })
    expect(body.toString()).toBe('strBookingSession=113264&strBookingQty=2')
  })

  it('never lets a payment total through', () => {
    const body = encodeMvcForm('payment', { strPayment: 'KNET', DisplayCost: '99.9', MovieCost: '1' })
    expect([...body.keys()]).toEqual(['strPayment'])
  })
})

describe('classifyMvcResult', () => {
  it('reads the MVC session-failure redirect', () => {
    expect(classifyMvcResult({ status: 200, finalPath: '/error/sessionfail', redirected: true })?.code).toBe('session_expired')
  })

  it('reads the MVC error redirect and server errors', () => {
    expect(classifyMvcResult({ status: 200, finalPath: '/error', redirected: true })?.code).toBe('mvc_error')
    expect(classifyMvcResult({ status: 500, finalPath: '/book-now/login', redirected: false })?.code).toBe('mvc_error')
  })

  it('accepts a normal page', () => {
    expect(classifyMvcResult({ status: 200, finalPath: '/book-now/select-category/seat-selection', redirected: true })).toBeNull()
  })
})

describe('submitMvcForm', () => {
  it('posts form-encoded with credentials and follows redirects', async () => {
    const fetcher = vi.fn().mockResolvedValue(reply(200, 'http://localhost/book-now/select-category/seat-selection', true))
    const result = await submitMvcForm(mvcRoutes.selectCategory, 'selectCategory', { strBookingQty: '2' }, { fetcher })
    expect(result.finalPath).toBe('/book-now/select-category/seat-selection')
    const [url, init] = fetcher.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('/book-now/select-category')
    expect(init).toMatchObject({ method: 'POST', credentials: 'include', redirect: 'follow' })
    expect(String(init.body)).toBe('strBookingQty=2')
  })

  it('reports an expired session', async () => {
    const fetcher = vi.fn().mockResolvedValue(reply(200, 'http://localhost/error/sessionfail', true))
    await expect(submitMvcForm(mvcRoutes.seatSelection, 'seatSelection', {}, { fetcher })).rejects.toMatchObject({ code: 'session_expired' })
  })

  it('reports a network failure', async () => {
    const fetcher = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'))
    await expect(submitMvcForm(mvcRoutes.login, 'payment', {}, { fetcher })).rejects.toBeInstanceOf(ApiError)
    await expect(submitMvcForm(mvcRoutes.login, 'payment', {}, { fetcher })).rejects.toMatchObject({ code: 'network' })
  })

  it('times out', async () => {
    const fetcher = vi.fn((_url: string, init: RequestInit) => new Promise<Response>((_resolve, reject) => {
      init.signal?.addEventListener('abort', () => reject(init.signal?.reason))
    }))
    await expect(submitMvcForm(mvcRoutes.payment, 'payment', {}, { fetcher: fetcher as unknown as typeof fetch, timeoutMs: 10 })).rejects.toMatchObject({ code: 'timeout' })
  })
})

describe('buildHandoffForm', () => {
  it('builds a hidden POST form with only accepted fields', () => {
    const form = buildHandoffForm(mvcRoutes.seatSelection, 'seatSelection', { strBookingSession: '1', hddSelectedSeats: 'A1', DisplayCost: '5' })
    expect(form.method).toBe('post')
    expect(form.getAttribute('action')).toBe('/book-now/select-category/seat-selection')
    expect([...form.querySelectorAll('input')].map((input) => input.name)).toEqual(['strBookingSession', 'hddSelectedSeats'])
  })
})
