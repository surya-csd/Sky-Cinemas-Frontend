/**
 * Compatibility rule, label only. The legacy MVC page (BookNowController.LoadSeatData ~line 864) titled these seats "handicapped
 * seat" by screen name, seat id and row, and drew them selectable whatever their status. The ASMX GetSeatLayoutNew does the opposite
 * for cinemas 6 and 7 (forces Sold). Those two behaviours disagree and no backend field (SeatStyle, Priority) identifies them, so
 * this only labels such a seat when it is otherwise available. It never changes a seat's state or makes it selectable.
 */
const LEGACY_ACCESSIBLE: readonly { screen: string; row: string; id: string }[] = [
  { screen: 'cinema 6', row: 'A', id: '8' },
  { screen: 'cinema 7', row: 'A', id: '11' },
  { screen: 'cinema 5', row: 'A', id: '11' },
]

export const isLegacyAccessibleSeat = (screen: string | null | undefined, row: string, id: string): boolean =>
  LEGACY_ACCESSIBLE.some((item) => item.screen === (screen ?? '').trim().toLowerCase() && item.row === row.toUpperCase() && item.id === id)
