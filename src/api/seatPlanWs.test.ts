// MOCKED: no request reaches the real service. Fixtures are invented and shaped like the Vista answers.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fullTheatre } from '@/features/booking/seatLayout/__fixtures__/theatre'
import { loadSeatLayout } from '@/features/booking/seatLayout/load'
import { wsClient } from './client'
import { fetchSeatPlanLayout, pricesByArea } from './seatPlanWs'

const asmx = (json: string) => `<?xml version="1.0" encoding="utf-8"?><string xmlns="https://www.skycinemaskw.com/">${json.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</string>`
const tickets = { ResponseCode: 0, Tickets: [
  { AreaCategoryCode: '0000000002', TicketTypeCode: '0001', Description: 'Standard', PriceInCents: 350, IsSoldOut: 0 },
  { AreaCategoryCode: '0000000001', TicketTypeCode: '0002', Description: 'Family', PriceInCents: 500, IsSoldOut: 0 },
] }

function serve(answers: Record<string, string>) {
  const calls: { op: string; body: URLSearchParams }[] = []
  vi.spyOn(wsClient, 'post').mockImplementation(async (url: string, body?: unknown) => {
    const op = url.split('/').pop() ?? ''
    calls.push({ op, body: new URLSearchParams(String(body)) })
    return { data: answers[op] ?? '' }
  })
  return calls
}

afterEach(() => vi.restoreAllMocks())

describe('pricesByArea', () => {
  it('converts cents to currency units per category', () => {
    expect(pricesByArea(tickets)).toEqual({ '0000000002': 3.5, '0000000001': 5 })
  })
  it('leaves out a category whose tickets disagree, and ignores bad entries', () => {
    const raw = { Tickets: [{ AreaCategoryCode: 'a', PriceInCents: 100 }, { AreaCategoryCode: 'a', PriceInCents: 200 }, { AreaCategoryCode: 'b', PriceInCents: 'x' }, null, { PriceInCents: 5 }, { AreaCategoryCode: 'c', PriceInCents: -1 }] }
    expect(pricesByArea(raw)).toEqual({})
    expect(pricesByArea(null)).toEqual({})
    expect(pricesByArea({ Tickets: 'x' })).toEqual({})
  })
})

describe('fetchSeatPlanLayout (mocked ASMX)', () => {
  it('reads the seat plan and prices with read-only operations only', async () => {
    const calls = serve({ GetSeatPlan: asmx(JSON.stringify(fullTheatre)), GetTicketPrices: asmx(JSON.stringify(tickets)) })
    const layout = await fetchSeatPlanLayout({ sessionId: '113262' })
    expect(vi.mocked(wsClient.post).mock.calls.every(([url]) => String(url).endsWith('/SeatPlan.asmx/' + String(url).split('/').pop()))).toBe(true)
    expect(calls.map((c) => c.op).sort()).toEqual(['GetSeatPlan', 'GetTicketPrices'])
    for (const call of calls) {
      expect(call.body.get('sessionid')).toBe('113262')
      expect(call.body.get('cinemaid')).toBe('0000000001')
      expect([...call.body.keys()].sort()).toEqual(['cinemaid', 'sessionid'])
    }
    expect(layout.areas.map((a) => [a.description, a.price])).toEqual([['General', 3.5], ['Family', 5]])
    expect(layout.seats.get('A-1')?.seat.state).toBe('available')
    expect(calls.some((c) => /order|BookSeat|CancelOrder|GetSeatLayout/.test(c.op))).toBe(false)
  })
  it('still shows the seats when the price call fails', async () => {
    serve({ GetSeatPlan: asmx(JSON.stringify(fullTheatre)), GetTicketPrices: '' })
    const layout = await fetchSeatPlanLayout({ sessionId: '1' })
    expect(layout.areas.every((a) => a.price === null)).toBe(true)
  })
  it('fails when the seat plan is empty, unreadable, or refused by Vista', async () => {
    serve({ GetSeatPlan: asmx(''), GetTicketPrices: asmx(JSON.stringify(tickets)) })
    await expect(fetchSeatPlanLayout({ sessionId: '1' })).rejects.toMatchObject({ kind: 'api' })
    vi.restoreAllMocks()
    serve({ GetSeatPlan: asmx('not json') })
    await expect(fetchSeatPlanLayout({ sessionId: '1' })).rejects.toMatchObject({ kind: 'malformed' })
    vi.restoreAllMocks()
    serve({ GetSeatPlan: asmx(JSON.stringify({ ResponseCode: 5, ErrorDescription: 'No such session', SeatLayoutData: null })) })
    await expect(fetchSeatPlanLayout({ sessionId: '1' })).rejects.toMatchObject({ kind: 'api', message: 'No such session' })
  })
  it('plugs into the loader used by the seat page', async () => {
    serve({ GetSeatPlan: asmx(JSON.stringify(fullTheatre)), GetTicketPrices: asmx(JSON.stringify(tickets)) })
    const layout = await loadSeatLayout((request, signal) => fetchSeatPlanLayout(request, signal), { sessionId: '113262', categoryId: '0000000002', quantity: 2 })
    expect(layout.seats.size).toBeGreaterThan(0)
  })
})
