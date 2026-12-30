import { describe, expect, it } from 'vitest'
import { isFree, priceOrder } from './pricing'
import type { SeatPlan } from './types'

const plan: SeatPlan = {
  capacity: 20,
  sections: [
    { name: 'General', price: 3.5, rows: [{ label: 'A', seats: 10, taken: [] }] },
    { name: 'Family', price: 5, family: true, rows: [{ label: 'E', seats: 10, taken: [] }] },
  ],
}

describe('priceOrder', () => {
  it('is unavailable without a seat plan, never zero', () => {
    expect(priceOrder(null, ['A-1']).status).toBe('unavailable')
  })
  it('prices a single section', () => {
    expect(priceOrder(plan, ['A-1', 'A-2'])).toMatchObject({ status: 'priced', seatsTotal: 7 })
  })
  it('groups mixed sections and avoids float drift', () => {
    const order = priceOrder(plan, ['A-1', 'E-1', 'E-2'])
    expect(order).toMatchObject({ status: 'priced', seatsTotal: 13.5 })
    if (order.status === 'priced') expect(order.lines.map((line) => line.section)).toEqual(['General', 'Family'])
  })
  it('is unavailable for a seat outside the plan', () => {
    expect(priceOrder(plan, ['Z-9'])).toMatchObject({ status: 'unavailable' })
  })
  it('prices an empty selection as zero seats', () => {
    expect(priceOrder(plan, [])).toMatchObject({ status: 'priced', seatsTotal: 0 })
  })
})

describe('isFree', () => {
  const taken: SeatPlan = { capacity: 5, sections: [{ name: 'G', price: 1, rows: [{ label: 'A', seats: 5, taken: [2] }] }] }
  it('accepts a free seat', () => expect(isFree(taken, 'A-1')).toBe(true))
  it('rejects a sold seat', () => expect(isFree(taken, 'A-2')).toBe(false))
  it('rejects seats outside the plan', () => {
    expect(isFree(taken, 'A-9')).toBe(false)
    expect(isFree(taken, 'Z-1')).toBe(false)
    expect(isFree(taken, 'junk')).toBe(false)
  })
})
