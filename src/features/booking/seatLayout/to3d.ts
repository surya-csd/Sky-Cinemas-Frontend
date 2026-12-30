import type { PlanSeat } from '../seatModel'
import { allowsArea, FAMILY_AREA_CODE, type AreaFilter } from './selection'
import type { SeatLayout } from './types'

/** A seat for the 3D hall: the plain PlanSeat plus where it sits in the drawn grid. */
export interface HallSeat extends PlanSeat {
  /** Absolute column in the shared grid (from ColumnIndex), so aisles in the data stay aisles in 3D. */
  col: number
  /** Width of the widest row across every area. */
  cols: number
}

/**
 * Turns the parsed Areas → Rows → Seats layout into the seats the 3D hall draws. Nothing is invented: positions come from
 * ColumnIndex, statuses from the parsed state and prices from the ticket price of the seat's own area (0 when unknown, and the
 * tooltip then hides the price). The 2D map draws the screen at the bottom, so its first row is the farthest one; the 3D hall
 * wants the row nearest the screen first, so areas and rows are walked back to front.
 */
export function layoutToHallSeats(layout: SeatLayout, vip: boolean, category: AreaFilter): HallSeat[] {
  const cols = Math.max(1, ...layout.areas.flatMap((area) => area.rows.map((row) => row.cells.length)))
  const out: HallSeat[] = []
  for (const area of [...layout.areas].reverse()) {
    const allowed = allowsArea(area, category)
    for (const row of [...area.rows].reverse()) {
      row.cells.forEach((seat, col) => {
        if (!seat) return
        out.push({
          id: seat.key,
          row: seat.row,
          number: Number(seat.number) || col + 1,
          category: vip ? 'vip' : area.categoryCode === FAMILY_AREA_CODE ? 'family' : 'standard',
          status: seat.state === 'sold' ? 'booked' : seat.state === 'available' && allowed ? 'available' : 'unavailable',
          price: area.price ?? 0,
          col,
          cols,
        })
      })
    }
  }
  return out
}
