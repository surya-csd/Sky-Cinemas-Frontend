import type { Order, PricedLine } from '../pricing'
import type { SeatCategory } from '../seatModel'
import type { LayoutArea, SeatLayout } from './types'

/** Legacy site: category code 0000000001 is Family; every other area category is General. */
export const FAMILY_AREA_CODE = '0000000001'

/**
 * Which areas a visitor may sit in. 'vip' is a VIP session: its lounge is one class of seat that Vista files under area category 0000000001
 * (verified live on session 113291), so the Family/General split does not apply and every area with a category code is open.
 */
export type AreaFilter = SeatCategory | 'vip'

/** An area without a category code matches no ticket category, so its seats can never be chosen. */
export const allowsArea = (area: LayoutArea, category: AreaFilter) =>
  area.categoryCode !== '' && (category === 'vip' || (area.categoryCode === FAMILY_AREA_CODE) === (category === 'family'))

/** A seat can be picked when it is free and sits in an area of the chosen ticket category. */
export function isSelectable(layout: SeatLayout, key: string, category: AreaFilter): boolean {
  const found = layout.seats.get(key)
  return Boolean(found) && found?.seat.state === 'available' && allowsArea(found.area, category)
}

export type Rejection = 'unknown_seat' | 'not_available' | 'other_category' | 'quantity'

export interface SelectionResult {
  selected: string[]
  /** Why the click changed nothing. Absent when it did. */
  rejected?: Rejection
}

/**
 * Select or deselect one seat. Deselecting always works. A new pick is refused, and nothing is dropped, when the chosen number
 * of tickets is already selected: the visitor must deselect a seat first. Duplicates are impossible by construction.
 */
export function selectSeat(layout: SeatLayout, selected: string[], key: string, quantity: number, category: AreaFilter): SelectionResult {
  if (selected.includes(key)) return { selected: selected.filter((item) => item !== key) }
  const found = layout.seats.get(key)
  if (!found) return { selected, rejected: 'unknown_seat' }
  if (found.seat.state !== 'available') return { selected, rejected: 'not_available' }
  if (!allowsArea(found.area, category)) return { selected, rejected: 'other_category' }
  if (selected.length >= Math.max(1, quantity)) return { selected, rejected: 'quantity' }
  return { selected: [...selected, key] }
}

export const rejectionMessage = (rejection: Rejection, quantity: number) =>
  ({
    unknown_seat: 'That seat is not part of this layout.',
    not_available: 'That seat is not available.',
    other_category: 'That seat belongs to a different ticket category.',
    quantity: `You can book up to ${quantity} seats at a time. Remove a seat to pick another.`,
  })[rejection]

/**
 * Splits a requested selection (from an old link, or after the layout was refreshed) into seats that can still be chosen and
 * seats that cannot. Nothing is trimmed to the quantity: a surplus is reported by checkQuantity so the visitor decides what to drop.
 */
export function reconcileSelection(layout: SeatLayout, requested: string[], category: AreaFilter) {
  const unique = [...new Set(requested)]
  const kept = unique.filter((key) => isSelectable(layout, key, category))
  return { kept, droppedKeys: unique.filter((key) => !kept.includes(key)), dropped: requested.length - kept.length }
}

/** Chosen seats grouped by area, with the area's ticket price when known. */
export function describeSelection(layout: SeatLayout, selected: string[]) {
  const groups = new Map<string, { area: LayoutArea; seats: string[] }>()
  for (const key of selected) {
    const found = layout.seats.get(key)
    if (!found) continue
    const id = `${found.area.number}|${found.area.categoryCode}`
    const group = groups.get(id) ?? { area: found.area, seats: [] }
    group.seats.push(key)
    groups.set(id, group)
  }
  return [...groups.values()]
}

/** How many seats the visitor could pick right now, so "no seats" and "not enough seats" can be said plainly. */
export function countSelectable(layout: SeatLayout, category: AreaFilter): number {
  let count = 0
  for (const { seat, area } of layout.seats.values()) if (seat.state === 'available' && allowsArea(area, category)) count++
  return count
}

export function checkQuantity(selected: string[], quantity: number) {
  const remaining = quantity - selected.length
  return { complete: remaining === 0, remaining: Math.max(0, remaining), excess: Math.max(0, -remaining) }
}

/** Shown total only. A seat in an unpriced area makes the whole order unavailable, never zero. The server prices the real order. */
export function priceLayoutOrder(layout: SeatLayout, selected: string[]): Order {
  const lines = new Map<string, PricedLine>()
  for (const key of selected) {
    const found = layout.seats.get(key)
    if (!found) return { status: 'unavailable', reason: `Seat ${key} is not in this layout.` }
    if (found.area.price === null) return { status: 'unavailable', reason: `No price is available for seat ${key}.` }
    const name = found.area.description || found.area.categoryCode
    const line = lines.get(name) ?? { section: name, seats: [], unit: found.area.price, subtotal: 0 }
    line.seats.push(key)
    line.subtotal = Math.round((line.subtotal + found.area.price) * 1000) / 1000
    lines.set(name, line)
  }
  const all = [...lines.values()]
  return { status: 'priced', lines: all, seatsTotal: Math.round(all.reduce((sum, line) => sum + line.subtotal, 0) * 1000) / 1000 }
}

/** Free seats per ticket category, counted from the real seat plan (Family area vs every other area). */
export function categoryAvailability(layout: SeatLayout): { general: number; family: number } {
  const counts = { general: 0, family: 0 }
  for (const { seat, area } of layout.seats.values()) {
    if (seat.state !== 'available' || area.categoryCode === '') continue
    counts[area.categoryCode === FAMILY_AREA_CODE ? 'family' : 'general']++
  }
  return counts
}
