import { describe, expect, it, vi } from 'vitest'
import seatPlan from './seatLayout/__fixtures__/live-seat-plan-113289.json'
import ticketPrices from './seatLayout/__fixtures__/live-ticket-prices-113289.json'
import { pricesByArea } from '@/api/seatPlanWs'
import { validateFreshPlan } from './freshValidation'
import { parseSeatLayout } from './seatLayout/parse'

const layout = parseSeatLayout(seatPlan, pricesByArea(ticketPrices))
const categories = [{ id: '0000000001', name: 'Family' }, { id: '0000000002', name: 'Bachelor' }]
const base = { loadLayout: async () => layout, loadCategories: async () => categories, seats: ['A-1', 'A-2'], quantity: 2, filter: 'general' as const }

describe('fresh seat-plan check on Continue', () => {
  it('passes when every seat is free, the quantity matches and the category exists', async () => {
    expect(await validateFreshPlan(base)).toMatchObject({ ok: true, categoryId: '0000000002' })
  })
  it('rejects a seat that is no longer free and names it', async () => {
    expect(await validateFreshPlan({ ...base, seats: ['D-4', 'A-2'] })).toMatchObject({ ok: false, reason: 'unavailable', seats: ['D-4'] })
  })
  it('rejects a quantity mismatch or duplicate seats', async () => {
    expect(await validateFreshPlan({ ...base, quantity: 3 })).toEqual({ ok: false, reason: 'quantity' })
    expect(await validateFreshPlan({ ...base, seats: ['A-1', 'A-1'] })).toEqual({ ok: false, reason: 'quantity' })
  })
  it('rejects a category the server no longer lists', async () => {
    expect(await validateFreshPlan({ ...base, loadCategories: async () => [{ id: '0000000001', name: 'Family' }] })).toEqual({ ok: false, reason: 'category' })
  })
  it('treats a failed refresh or a network error as not valid', async () => {
    expect(await validateFreshPlan({ ...base, loadLayout: vi.fn().mockRejectedValue(new Error('HTTP 500')) })).toEqual({ ok: false, reason: 'refresh_failed' })
    expect(await validateFreshPlan({ ...base, loadCategories: vi.fn().mockRejectedValue(new TypeError('Failed to fetch')) })).toEqual({ ok: false, reason: 'refresh_failed' })
  })
  it('needs no category for VIP', async () => {
    expect(await validateFreshPlan({ ...base, loadCategories: async () => [], filter: 'vip' })).toMatchObject({ ok: true, categoryId: '' })
  })
})
