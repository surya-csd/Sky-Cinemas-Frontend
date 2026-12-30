// REAL responses captured once, read-only, from GetSeatPlan and GetTicketPrices for session 113289 on 2026-12-22 (no token, no personal data).
import { describe, expect, it, vi } from 'vitest'
import seatPlan from '@/features/booking/seatLayout/__fixtures__/live-seat-plan-113289.json'
import ticketPrices from '@/features/booking/seatLayout/__fixtures__/live-ticket-prices-113289.json'
import { parseSeatLayout } from '@/features/booking/seatLayout/parse'
import { selectSeat } from '@/features/booking/seatLayout/selection'
import { wsClient } from './client'
import { fetchSeatPlanLayout, pricesByArea } from './seatPlanWs'

const asmx = (json: unknown) => `<?xml version="1.0" encoding="utf-8"?>\r\n<string xmlns="https://www.skycinemaskw.com/">${JSON.stringify(json).replace(/&/g, '&amp;').replace(/</g, '&lt;')}</string>`

describe('real seat plan (session 113289)', () => {
  const layout = parseSeatLayout(seatPlan, pricesByArea(ticketPrices))
  it('maps both areas with their rows, ignoring Vista padding rows without a name', () => {
    expect(layout.areas.map((a) => [a.description, a.categoryCode, a.rows.map((r) => r.name).join('')])).toEqual([
      ['Family', '0000000001', 'HGFE'],
      ['Bachelor', '0000000002', 'DCBA'],
    ])
    expect(layout.warnings).toEqual([])
  })
  it('keeps the seat count, status split and gaps from ColumnIndex', () => {
    const all = [...layout.seats.values()].map((x) => x.seat)
    expect(all).toHaveLength(103)
    expect(all.filter((s) => s.state === 'available')).toHaveLength(98)
    expect(all.filter((s) => s.state === 'sold')).toHaveLength(5)
    const g = layout.areas[0]?.rows.find((r) => r.name === 'G')
    expect(g?.cells.slice(0, 5)).toEqual([null, null, null, null, null]) // seats start at column 5
    expect(g?.cells).toHaveLength(17)
    expect(layout.areas[0]?.rows.find((r) => r.name === 'H')?.cells).toHaveLength(19)
  })
  it('prices both categories at 3.500 from 350 cents', () => {
    expect(pricesByArea(ticketPrices)).toEqual({ '0000000001': 3.5, '0000000002': 3.5 })
    expect(layout.areas.map((a) => a.price)).toEqual([3.5, 3.5])
  })
  it('only lets Family seats be chosen for Family tickets, and never a sold seat', () => {
    const sold = [...layout.seats.values()].find((x) => x.seat.state === 'sold')!
    expect(selectSeat(layout, [], sold.seat.key, 2, sold.area.categoryCode === '0000000001' ? 'family' : 'general').rejected).toBe('not_available')
    expect(selectSeat(layout, [], 'A-1', 2, 'family').rejected).toBe('other_category')
  })
  it('passes through the ASMX wrapper end to end', async () => {
    vi.spyOn(wsClient, 'post').mockImplementation(async (url: string) => ({ data: asmx(url.endsWith('GetSeatPlan') ? seatPlan : ticketPrices) }))
    const result = await fetchSeatPlanLayout({ sessionId: '113289' })
    expect(result.seats.size).toBe(103)
    vi.restoreAllMocks()
  })
})
