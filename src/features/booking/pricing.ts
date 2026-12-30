import type { SeatPlan } from './types'

export interface PricedLine {
  section: string
  seats: string[]
  unit: number
  subtotal: number
}

export type Order =
  | { status: 'priced'; lines: PricedLine[]; seatsTotal: number }
  | { status: 'unavailable'; reason: string }

/**
 * The only place a seat total is calculated. A missing plan or an unknown seat is reported as
 * unavailable, never as zero. The server must still price the order before payment.
 */
export function priceOrder(plan: SeatPlan | null, seats: string[]): Order {
  if (!plan) return { status: 'unavailable', reason: 'Seat prices are not available yet.' }
  const lines = new Map<string, PricedLine>()
  for (const seat of seats) {
    const section = plan.sections.find((item) => item.rows.some((row) => seat.startsWith(`${row.label}-`)))
    if (!section || !Number.isFinite(section.price)) {
      return { status: 'unavailable', reason: `No price is available for seat ${seat}.` }
    }
    const line = lines.get(section.name) ?? { section: section.name, seats: [], unit: section.price, subtotal: 0 }
    line.seats.push(seat)
    line.subtotal = Math.round((line.subtotal + section.price) * 1000) / 1000
    lines.set(section.name, line)
  }
  const all = [...lines.values()]
  return { status: 'priced', lines: all, seatsTotal: Math.round(all.reduce((sum, line) => sum + line.subtotal, 0) * 1000) / 1000 }
}

/** True when the seat exists in the plan and has not been sold. */
export function isFree(plan: SeatPlan, seat: string): boolean {
  const [label, number] = seat.split('-')
  const row = plan.sections.flatMap((section) => section.rows).find((item) => item.label === label)
  const n = Number(number)
  return Boolean(row) && Number.isInteger(n) && n >= 1 && n <= (row?.seats ?? 0) && !row?.taken.includes(n)
}
