import type { TicketCategory } from '@/api/types'
import { maxSeats } from '@/config/booking'
import { FAMILY_AREA_CODE, reconcileSelection, type AreaFilter } from './seatLayout/selection'
import type { SeatLayout } from './seatLayout/types'

/** The booking server's category for the chosen ticket type (never guessed): Family is area category 0000000001. */
export const resolveCategoryId = (categories: TicketCategory[] | undefined, family: boolean) =>
  categories?.find((item) => (item.id === FAMILY_AREA_CODE) === family)?.id

export type FreshResult =
  | { ok: true; layout: SeatLayout; categoryId: string }
  | { ok: false; reason: 'unavailable'; seats: string[]; layout: SeatLayout }
  | { ok: false; reason: 'quantity' | 'category' | 'refresh_failed' }

interface Input {
  /** Read-only seat plan fetch. */
  loadLayout: () => Promise<SeatLayout>
  /** Read-only ticket category fetch. */
  loadCategories: () => Promise<TicketCategory[]>
  seats: string[]
  quantity: number
  filter: AreaFilter
}

/**
 * The check run when the visitor clicks Continue: a fresh, read-only look at the seat plan and categories. It holds nothing; the
 * booking server and Vista stay the final authority.
 */
export async function validateFreshPlan({ loadLayout, loadCategories, seats, quantity, filter }: Input): Promise<FreshResult> {
  let layout: SeatLayout
  let categories: TicketCategory[]
  try {
    ;[layout, categories] = await Promise.all([loadLayout(), loadCategories()])
  } catch {
    return { ok: false, reason: 'refresh_failed' }
  }
  if (seats.length < 1 || seats.length > maxSeats || seats.length !== quantity || new Set(seats).size !== seats.length) return { ok: false, reason: 'quantity' }
  const categoryId = resolveCategoryId(categories, filter === 'family')
  // VIP has no category step: the booking server fills in its own VIP category, so none is needed here.
  if (!categoryId && filter !== 'vip') return { ok: false, reason: 'category' }
  const gone = reconcileSelection(layout, seats, filter).droppedKeys
  if (gone.length > 0) return { ok: false, reason: 'unavailable', seats: gone, layout }
  return { ok: true, layout, categoryId: categoryId ?? '' }
}
