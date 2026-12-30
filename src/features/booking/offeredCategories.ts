import type { TicketCategory } from '@/api/types'
import type { Category } from './CategoryPicker'

/**
 * The ticket categories the live service offers for a show, with its own names. Legacy rule: area category 0000000001 is the Family
 * area; every other category is shown as General. Nothing is added: a category the service does not return is not offered.
 */
export function offeredCategories(list: TicketCategory[] | undefined): Partial<Record<Category, string>> | undefined {
  if (!list || list.length === 0) return undefined
  const offered: Partial<Record<Category, string>> = {}
  for (const item of list) {
    const key: Category = item.id === '0000000001' ? 'family' : 'general'
    offered[key] ??= item.name
  }
  return offered
}
