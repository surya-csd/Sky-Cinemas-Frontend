import type { SeatPlan } from './types'

export type SeatCategory = 'family' | 'general'

/** Which seats the visitor may pick: General buyers cannot take Family seats and the other way round. VIP shows only VIP seats. */
export const allowsSection = (section: SeatPlan['sections'][number], vip: boolean, category: SeatCategory) =>
  vip || Boolean(section.family) === (category === 'family')

export interface PlanSeat {
  id: string
  row: string
  number: number
  category: 'standard' | 'vip' | 'family'
  status: 'available' | 'booked' | 'unavailable'
  price: number
}

/** Flattens the seat plan returned by the API into plain seats. Positions are worked out by the 3D module. */
export function toPlanSeats(plan: SeatPlan, vip: boolean, category: SeatCategory): PlanSeat[] {
  return plan.sections.flatMap((section) =>
    section.rows.flatMap((row) =>
      Array.from({ length: row.seats }, (_, index) => {
        const number = index + 1
        const allowed = allowsSection(section, vip, category)
        return {
          id: `${row.label}-${number}`,
          row: row.label,
          number,
          category: vip ? ('vip' as const) : section.family ? ('family' as const) : ('standard' as const),
          status: row.taken.includes(number) ? ('booked' as const) : allowed ? ('available' as const) : ('unavailable' as const),
          price: section.price,
        }
      }),
    ),
  )
}
