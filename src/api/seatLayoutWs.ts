import { env } from '@/config/env'
import { SeatLayoutError, type LayoutArea, type LayoutRow, type LayoutSeat, type SeatLayout, type SeatLayoutRequest } from '@/features/booking/seatLayout/types'
import { wsCall } from './client'
import { sideEffectOperations } from './endpoints'
import { field } from './wsParsers'

const kids = (parent: Element | null) => (parent ? Array.from(parent.children) : [])
const named = (parent: Element, name: string) => kids(parent).find((node) => node.localName === name) ?? null

/**
 * GetSeatLayoutNew answer (AreaList) → Areas → Rows → Seats. Shape from the service source (Cinemas.cs AreaList/AreaEntity/RowEntity/SeatEntity):
 * - status.StatusID "1" = ok; "0" carries a description ("Seats  Sold  Out", "unable to communicate...").
 * - arealist/*: AreaCode, AreaDescription, TicketTypeCode, PriceInAed (price in currency units, already divided by 100), rowlist.
 * - rowlist/*: PhysicalName, seatlist. seatlist/*: Id, SeatNumber, SeatStyle, Status, AreaCode, PassingValue.
 * - Seat Status is Empty, Sold, Placeholder or Space. The service folds Vista's Sold, House and Broken into "Sold", so a separate
 *   "blocked" state cannot come from this response. Placeholder and Space are not drawn (they keep the column as a gap).
 */
export function parseAreaList(root: Element): SeatLayout {
  const status = named(root, 'status')
  const id = status ? field(status, 'StatusID') : null
  if (id !== '1') {
    const description = (status && field(status, 'StatusDescription')) || 'The cinema system refused the request.'
    throw new SeatLayoutError(/sold\s+out/i.test(description) ? 'empty' : 'api', description.replace(/\s+/g, ' '))
  }
  const seats = new Map<string, { seat: LayoutSeat; area: LayoutArea }>()
  const areas: LayoutArea[] = []
  for (const [index, rawArea] of kids(named(root, 'arealist')).entries()) {
    const code = field(rawArea, 'AreaCode')
    if (!code) throw new SeatLayoutError('malformed', 'Seat layout is invalid: an area has no AreaCode.')
    const price = Number(field(rawArea, 'PriceInAed'))
    const area: LayoutArea = {
      number: index + 1,
      categoryCode: code,
      description: field(rawArea, 'AreaDescription') ?? '',
      price: field(rawArea, 'PriceInAed') !== null && Number.isFinite(price) && price >= 0 ? price : null,
      rows: [],
    }
    for (const rawRow of kids(named(rawArea, 'rowlist'))) {
      const name = field(rawRow, 'PhysicalName')
      if (!name) throw new SeatLayoutError('malformed', 'Seat layout is invalid: a row has no PhysicalName.')
      const cells: (LayoutSeat | null)[] = []
      for (const rawSeat of kids(named(rawRow, 'seatlist'))) {
        const seatId = field(rawSeat, 'Id')
        const status = field(rawSeat, 'Status')
        if (!seatId || (status !== 'Empty' && status !== 'Sold')) {
          cells.push(null)
          continue
        }
        const key = `${name}-${seatId}`
        if (seats.has(key)) throw new SeatLayoutError('malformed', `Seat layout is invalid: seat ${key} appears twice.`)
        const passingValue = field(rawSeat, 'PassingValue') ?? undefined
        const seat: LayoutSeat = { key, row: name, number: seatId, state: status === 'Empty' ? 'available' : 'sold', passingValue }
        cells.push(seat)
        seats.set(key, { seat, area })
      }
      if (cells.some(Boolean)) area.rows.push({ name, cells } satisfies LayoutRow)
    }
    areas.push(area)
  }
  if (seats.size === 0) throw new SeatLayoutError('empty', 'This screening has no seats to choose from.')
  return { areas, seats }
}

/**
 * Reads the seat map from the live service. SIDE EFFECT: the service opens a temporary Vista order and cancels it. Callers must
 * check env.liveSeatLayout first (seatLayoutSource does).
 */
export async function fetchSeatLayout(request: SeatLayoutRequest, signal?: AbortSignal): Promise<SeatLayout> {
  if (!request.categoryId || !request.quantity) throw new SeatLayoutError('unavailable', 'Choose a ticket category and quantity first.')
  const root = await wsCall(
    sideEffectOperations.seatLayout,
    { cinemaid: request.cinemaId || env.cinemaId, sessionid: request.sessionId, categoryID: request.categoryId, selectedQty: String(request.quantity) },
    signal,
  )
  return parseAreaList(root)
}
