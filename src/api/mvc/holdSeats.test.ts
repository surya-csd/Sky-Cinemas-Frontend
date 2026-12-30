import { describe, expect, it, vi } from 'vitest'
import { holdSeatsOnMvc, seatHoldFailureMessage } from './seatConfirm'

const cipher = (s: string) => btoa(s.padEnd(48, '.'))
const input = { quantity: 1, passingValues: ['#1|1|1|1|A1'.slice(1)] }
const redirect = () => ({ status: 0, type: 'opaqueredirect', url: '', redirected: false }) as unknown as Response

function setup(options: { before?: string | null; after?: string | null; answer?: () => Response }) {
  let jar = options.before === null ? 'a=b' : `ckBookingInfo=${options.before ?? cipher('entry')}`
  const fetcher = vi.fn(async () => {
    if (options.after !== undefined) jar = options.after === null ? 'a=b' : `ckBookingInfo=${options.after}`
    return (options.answer ?? redirect)()
  })
  return { fetcher: fetcher as unknown as typeof fetch, readCookies: () => jar }
}

describe('holdSeatsOnMvc', () => {
  it('succeeds when the server redirected and rewrote the booking cookie', async () => {
    const env = setup({ after: cipher('held') })
    await expect(holdSeatsOnMvc(input, env)).resolves.toBeUndefined()
    expect(env.fetcher).toHaveBeenCalledWith('/book-now/select-category/seat-selection', expect.objectContaining({ redirect: 'manual', method: 'POST' }))
  })

  it('throws seats_unavailable for the SeatsUnavailable page', async () => {
    const env = setup({ answer: () => new Response("<script>alert('SeatsUnavailable')</script>", { status: 200 }) })
    await expect(holdSeatsOnMvc(input, env)).rejects.toMatchObject({ code: 'seats_unavailable', message: expect.stringContaining('just taken') })
  })

  it('does not trust a redirect when the cookie did not change', async () => {
    await expect(holdSeatsOnMvc(input, setup({}))).rejects.toMatchObject({ code: 'hold_unconfirmed' })
  })

  it('does not trust a redirect that cleared the cookie', async () => {
    await expect(holdSeatsOnMvc(input, setup({ after: null }))).rejects.toMatchObject({ code: 'hold_unconfirmed' })
  })

  it('posts nothing without a booking cookie', async () => {
    const env = setup({ before: null })
    await expect(holdSeatsOnMvc(input, env)).rejects.toMatchObject({ code: 'session_expired' })
    expect(env.fetcher).not.toHaveBeenCalled()
  })
})

describe('seatHoldFailureMessage', () => {
  it('maps known and unknown alerts', () => {
    expect(seatHoldFailureMessage("alert('SeatsUnavailable')")).toContain('just taken')
    expect(seatHoldFailureMessage("alert('Oops')")).toContain('could not be held')
    expect(seatHoldFailureMessage('')).toContain('could not be held')
  })
})
