/** What is still missing before the visitor may go to the seat map, or null when the choice is complete. */
export function missingChoice(choice: { sessionChosen: boolean; needsCategory: boolean; categoryChosen: boolean; categoriesLoading: boolean }) {
  if (!choice.sessionChosen) return 'Choose a date and showtime to continue.'
  if (choice.categoriesLoading) return 'Checking the ticket categories for this show…'
  if (choice.needsCategory && !choice.categoryChosen) return 'Choose a ticket category to continue.'
  return null
}
