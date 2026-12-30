import { describe, expect, it } from 'vitest'
import { pricesByArea } from '@/api/seatPlanWs'
import { toSeatConfirmFields } from '@/api/mvc/seatConfirm'
import standard from './__fixtures__/live-seat-plan-113289.json'
import standardPrices from './__fixtures__/live-ticket-prices-113289.json'
import vip from './__fixtures__/live-seat-plan-vip-113291.json'
import vipPrices from './__fixtures__/live-ticket-prices-vip-113291.json'
import { legacySeatValue, parseSeatLayout } from './parse'

const std = parseSeatLayout(standard, pricesByArea(standardPrices))
const vipLayout = parseSeatLayout(vip, pricesByArea(vipPrices))
const value = (layout: typeof std, key: string) => layout.seats.get(key)?.seat.passingValue

describe('legacy seat value from the real Vista seat plan', () => {
  it('builds AreaCategoryCode|AreaNumber|RowIndex|ColumnIndex|SeatId for standard seats, from Vista indexes', () => {
    // Family area 1: rows H,G,F,E are RowIndex 0..3; row G starts at ColumnIndex 5 (so seat 1 is column 5, not column 0).
    expect(value(std, 'H-1')).toBe('0000000001|1|0|0|1')
    expect(value(std, 'G-1')).toBe('0000000001|1|1|5|1')
    // Bachelor area 2: Vista keeps the padding rows' indexes, so row D is RowIndex 4 and row A is 7.
    expect(value(std, 'D-1')).toBe('0000000002|2|4|5|1')
    expect(value(std, 'A-12')).toBe('0000000002|2|7|16|12')
  })
  it('builds the VIP lounge values (ids run right to left, pairs have gaps)', () => {
    expect(value(vipLayout, 'E-6')).toBe('0000000001|1|0|0|6')
    expect(value(vipLayout, 'E-1')).toBe('0000000001|1|0|9|1')
    expect(value(vipLayout, 'A-3')).toBe('0000000001|1|4|5|3')
  })
  it('gives no value to sold seats, and every available seat has a well-formed one', () => {
    for (const layout of [std, vipLayout]) {
      for (const { seat } of layout.seats.values()) {
        if (seat.state === 'available') expect(seat.passingValue).toMatch(/^\d+\|\d+\|\d+\|\d+\|[^|#\s]+$/)
        else expect(seat.passingValue).toBeUndefined()
      }
    }
    expect(value(vipLayout, 'C-4')).toBeUndefined() // sold in the capture
  })
  it('is accepted unchanged by the seat-confirm form, in order, for several seats', () => {
    const fields = toSeatConfirmFields({ quantity: 3, passingValues: ['A-1', 'A-2', 'B-7'].map((key) => value(std, key)!) })
    expect(fields).toEqual({
      hddSelectedSeats: '#0000000002|2|7|5|1#0000000002|2|7|6|2#0000000002|2|6|11|7',
      hddTicketQty: '3',
      strCancel: '0',
    })
  })
  it('matches the legacy field order for the same seat (cat, area, row, column, id)', () => {
    expect(legacySeatValue('0000000002', 2, { AreaNumber: 2, RowIndex: 7, ColumnIndex: 5 }, '1')).toBe('0000000002|2|7|5|1')
  })
})

describe('malformed or missing seat data', () => {
  const pos = { AreaNumber: 1, RowIndex: 2, ColumnIndex: 3 }
  it('returns null instead of guessing', () => {
    expect(legacySeatValue('', 1, pos, '4')).toBeNull() // no category
    expect(legacySeatValue('0000000001', null, pos, '4')).toBeNull() // no area number
    expect(legacySeatValue('0000000001', 1, null, '4')).toBeNull() // no position
    expect(legacySeatValue('0000000001', 1, { ...pos, RowIndex: undefined }, '4')).toBeNull()
    expect(legacySeatValue('0000000001', 1, { ...pos, ColumnIndex: -1 }, '4')).toBeNull()
    expect(legacySeatValue('0000000001', 1, { ...pos, ColumnIndex: 1.5 }, '4')).toBeNull()
    expect(legacySeatValue('0000000001', 1, { ...pos, RowIndex: '2' }, '4')).toBeNull() // a string is not a Vista index
    expect(legacySeatValue('0000000001', 1, pos, '')).toBeNull()
  })
  it('refuses delimiters or spaces inside a part, and an area that disagrees with the seat', () => {
    expect(legacySeatValue('0000000001', 1, pos, '4|5')).toBeNull()
    expect(legacySeatValue('0000000001', 1, pos, '4#')).toBeNull()
    expect(legacySeatValue('0000 1', 1, pos, '4')).toBeNull()
    expect(legacySeatValue('0000000001', 2, pos, '4')).toBeNull()
  })
  it('keeps a seat drawable but not sendable when its position is missing', () => {
    const raw = structuredClone(standard) as { SeatLayoutData: { Areas: { Rows: { Seats: { Position?: unknown }[] }[] }[] } }
    delete raw.SeatLayoutData.Areas[0]!.Rows[0]!.Seats[1]!.Position
    const layout = parseSeatLayout(raw, {})
    // Without Position there is no ColumnIndex either, so the seat is skipped by the existing rule and never offered.
    expect(layout.seats.has('H-2')).toBe(false)
    const raw2 = structuredClone(standard) as { SeatLayoutData: { Areas: { Rows: { Seats: { Position: { RowIndex?: number } }[] }[] }[] } }
    delete raw2.SeatLayoutData.Areas[0]!.Rows[0]!.Seats[1]!.Position.RowIndex
    const seat = parseSeatLayout(raw2, {}).seats.get('H-2')?.seat
    expect(seat?.state).toBe('available')
    expect(seat?.passingValue).toBeUndefined()
  })
})
