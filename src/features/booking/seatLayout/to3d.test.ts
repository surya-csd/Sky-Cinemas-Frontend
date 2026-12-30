import { describe, expect, it } from 'vitest'
import { pricesByArea } from '@/api/seatPlanWs'
import { layoutSeats } from '../three/layout'
import seatPlan from './__fixtures__/live-seat-plan-113289.json'
import ticketPrices from './__fixtures__/live-ticket-prices-113289.json'
import { parseSeatLayout } from './parse'
import { layoutToHallSeats } from './to3d'

const layout = parseSeatLayout(seatPlan, pricesByArea(ticketPrices))

describe('3D hall from the real seat plan', () => {
  it('keeps every seat, with the 2D map keys as ids and rows nearest the screen first', () => {
    const seats = layoutToHallSeats(layout, false, 'general')
    expect(seats).toHaveLength(103)
    expect(new Set(seats.map((s) => s.id)).size).toBe(103)
    expect([...new Set(seats.map((s) => s.row))].join('')).toBe('ABCDEFGH')
    expect(seats.every((s) => layout.seats.has(s.id))).toBe(true)
  })
  it('only offers seats of the ticket category, and shows sold seats as booked', () => {
    const general = layoutToHallSeats(layout, false, 'general')
    expect(general.filter((s) => s.status === 'available')).toHaveLength(43)
    expect(general.filter((s) => s.status === 'booked')).toHaveLength(5)
    expect(general.filter((s) => s.category === 'family')).toHaveLength(55)
    expect(layoutToHallSeats(layout, false, 'family').filter((s) => s.status === 'available')).toHaveLength(55)
  })
  it('marks every seat VIP on a VIP session and takes prices from the area, never a guess', () => {
    const vip = layoutToHallSeats(layout, true, 'general')
    expect(vip.every((s) => s.category === 'vip')).toBe(true)
    expect(vip.every((s) => s.price === 3.5)).toBe(true)
  })
  it('places seats by their column, so gaps stay gaps and rows stay aligned', () => {
    const { seats } = layoutSeats(layoutToHallSeats(layout, false, 'general'))
    const xOf = (id: string) => seats.find((s: { id: string }) => s.id === id).x
    // Row H (19 seats) and row G (columns 5..16) share one grid: column 9 of both rows lines up.
    const h = layout.areas[0]!.rows.find((r) => r.name === 'H')!.cells[9]!.key
    const g = layout.areas[0]!.rows.find((r) => r.name === 'G')!.cells[9]!.key
    expect(xOf(h)).toBeCloseTo(0, 5)
    expect(xOf(g)).toBeCloseTo(xOf(h), 5)
    // The 3D map is mirror-symmetric about the hall centre for the full row.
    const first = layout.areas[0]!.rows.find((r) => r.name === 'H')!.cells[0]!.key
    const last = layout.areas[0]!.rows.find((r) => r.name === 'H')!.cells[18]!.key
    expect(xOf(first)).toBeCloseTo(-xOf(last), 5)
  })
  it('keeps the old numbered placement for plans without columns', () => {
    const { seats } = layoutSeats([1, 2, 3, 4].map((n) => ({ id: `A-${n}`, row: 'A', number: n, category: 'standard', status: 'available', price: 1 })))
    expect(seats[1].x).toBeLessThan(0)
    expect(seats[2].x).toBeGreaterThan(0)
    expect(seats[2].x - seats[1].x).toBeGreaterThan(1) // the centre aisle
  })
})

// REAL VIP lounge (session 113291, 2026-12-22): one area named "Family" under category 0000000001, loungers in pairs with 2-column gaps.
describe('real VIP lounge (session 113291)', async () => {
  const vipPlan = (await import('./__fixtures__/live-seat-plan-vip-113291.json')).default
  const vipPrices = (await import('./__fixtures__/live-ticket-prices-vip-113291.json')).default
  const { selectSeat, countSelectable } = await import('./selection')
  const vipLayout = parseSeatLayout(vipPlan, pricesByArea(vipPrices))
  it('reads 30 loungers in rows E..A, paired by column, priced 10.000', () => {
    expect(vipLayout.warnings).toEqual([])
    expect(vipLayout.seats.size).toBe(30)
    expect(vipLayout.areas[0]?.rows.map((r) => r.name).join('')).toBe('EDCBA')
    expect(vipLayout.areas[0]?.rows[0]?.cells.map((c) => (c ? 1 : 0)).join('')).toBe('1100110011')
    expect(vipLayout.areas[0]?.price).toBe(10)
  })
  it('lets a VIP buyer pick VIP seats even though Vista files them under the Family area code', () => {
    expect(countSelectable(vipLayout, 'vip')).toBe(28)
    expect(countSelectable(vipLayout, 'general')).toBe(0)
    expect(selectSeat(vipLayout, [], 'A-6', 2, 'vip').selected).toEqual(['A-6'])
    expect(selectSeat(vipLayout, [], 'C-4', 2, 'vip').rejected).toBe('not_available')
  })
  it('builds a wide-spaced VIP hall with the pairs preserved', () => {
    const hall = layoutToHallSeats(vipLayout, true, 'vip')
    expect(hall.filter((s) => s.status === 'available')).toHaveLength(28)
    const { seats } = layoutSeats(hall)
    const row = seats.filter((s: { row: string }) => s.row === 'A').sort((a: { x: number }, b: { x: number }) => a.x - b.x)
    expect(row[1].x - row[0].x).toBeCloseTo(row[3].x - row[2].x, 5)
    expect(row[2].x - row[1].x).toBeGreaterThan(row[1].x - row[0].x) // the gap between pairs is wider than inside a pair
  })
})
