import type { SeatPlan } from './types'

/** Free seats per category in a plan. Null plan means the count is unknown. */
export function availability(plan: SeatPlan | null) {
  if (!plan) return undefined
  const free = (family: boolean) =>
    plan.sections.filter((section) => Boolean(section.family) === family).reduce((sum, section) => sum + section.rows.reduce((rows, row) => rows + row.seats - row.taken.length, 0), 0)
  return { general: free(false), family: free(true) }
}
