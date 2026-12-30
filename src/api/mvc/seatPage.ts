import { SeatLayoutError, type LayoutArea, type LayoutRow, type LayoutSeat, type SeatLayout, type SeatLayoutRequest } from '@/features/booking/seatLayout/types'
import { defaultCinemaId, toBookingInitFields, validateBookingSelection } from './bookingInit'
import { movieInfoBookingRoute, mvcRoutes } from './endpoints'
import { submitMvcForm } from './mvcClient'

/**
 * Reads the seat map the legacy MVC site already renders. Shape from BookNowController.LoadSeatData:
 *   <section class='select-seat'>
 *     <ul data-row='A'> <li class='alpha-seat'>A</li> … <li class='alpha-seat'>A</li></ul>        (first area)
 *     <section class='bach-seat'><ul data-row='…'>…</ul></section>                               (every further area)
 * Seat items, in column order:
 *   <li class='no-seat'>             a gap (ColumnIndex difference)
 *   <li class='sold-seat'><span>id   Sold, House or Broken (the legacy page does not tell them apart)
 *   <li id='td_CODE|AREA|ROW|COL|ID' class='… available' onclick='getvalue("CODE|AREA|ROW|COL|ID",this.id,"A5","CODE","PRICE")'>
 *   <li class='family-seat|bachelor-seat'><span>id   a seat of another ticket category (no id: its status is not sent)
 * Prices are what the legacy page prints (strLayoutPrice, currency units). Area names are not in the HTML.
 */
const ONCLICK = /getvalue\("([^"]*)",\s*this\.id,\s*"([^"]*)",\s*"([^"]*)",\s*"([^"]*)"\)/
const SEAT_VALUE = /^[^|#]+\|\d+\|\d+\|\d+\|[^|#]+$/

const isSeatItem = (item: Element) => !item.classList.contains('alpha-seat')

export function parseSeatPageHtml(html: string, names: Readonly<Record<string, string>> = {}): SeatLayout {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const container = doc.querySelector('.select-seat')
  if (!container) {
    const message = doc.querySelector('h4')?.textContent?.replace(/\s+/g, ' ').trim() ?? ''
    if (/sold\s*out/i.test(message)) throw new SeatLayoutError('empty', 'Seats are sold out for this screening.')
    if (/unable to connect/i.test(message)) throw new SeatLayoutError('api', 'The cinema system is not reachable right now. Please try again shortly.')
    throw new SeatLayoutError('api', 'The seat map could not be loaded.')
  }

  const groups: Element[][] = [Array.from(container.children).filter((node) => node.matches('ul[data-row]'))]
  for (const section of Array.from(container.children).filter((node) => node.matches('section.bach-seat'))) {
    groups.push(Array.from(section.querySelectorAll('ul[data-row]')))
  }

  const warnings: string[] = []
  const seats = new Map<string, { seat: LayoutSeat; area: LayoutArea }>()
  const areas: LayoutArea[] = []

  for (const [areaIndex, lists] of groups.entries()) {
    const area: LayoutArea = { number: areaIndex + 1, categoryCode: '', description: '', price: null, rows: [] }
    for (const list of lists) {
      const name = (list.getAttribute('data-row') ?? '').trim()
      if (!name) {
        warnings.push('A row without a name was skipped.')
        continue
      }
      const cells: (LayoutSeat | null)[] = []
      for (const item of Array.from(list.children).filter(isSeatItem)) {
        const column = cells.length
        const label = item.querySelector('span')?.textContent?.trim() ?? ''
        if (item.classList.contains('no-seat')) {
          cells.push(null)
          continue
        }
        const value = (item.getAttribute('id') ?? '').replace(/^td_/, '')
        let seat: LayoutSeat
        if (value && SEAT_VALUE.test(value) && item.classList.contains('available')) {
          const [code = '', , rowIndex = '', , id = ''] = value.split('|')
          const click = ONCLICK.exec(item.getAttribute('onclick') ?? '')
          if (!area.categoryCode) {
            area.categoryCode = code
            area.description = names[code] ?? ''
            const price = click ? Number(click[4]) : Number.NaN
            area.price = Number.isFinite(price) && price >= 0 ? price : null
          }
          seat = { key: `${name}-${id}`, row: name, number: id, state: 'available', passingValue: `#${value}`, column, rowIndex: Number(rowIndex) }
        } else if (item.classList.contains('sold-seat') && label) {
          seat = { key: `${name}-${label}`, row: name, number: label, state: 'sold', column }
        } else if (label) {
          // Another category's seat, or markup this reader does not know: shown, never selectable.
          seat = { key: `${name}-${label}`, row: name, number: label, state: 'unknown', column }
        } else {
          warnings.push(`A seat in row ${name} had no number and was skipped.`)
          cells.push(null)
          continue
        }
        const clash = seats.get(seat.key)
        // The same row name in another area is a different seat; only a repeat inside one area is suspicious.
        if (clash && clash.area !== area) seat.key = `${seat.key}~${area.number}`
        const duplicate = seats.get(seat.key)
        if (duplicate) {
          warnings.push(`Seat ${seat.key} appears more than once; it was made unavailable.`)
          duplicate.seat.state = 'unknown'
          cells.push(null)
          continue
        }
        cells.push(seat)
        seats.set(seat.key, { seat, area })
      }
      if (cells.some(Boolean)) area.rows.push({ name, cells } satisfies LayoutRow)
    }
    if (area.rows.length > 0) areas.push(area)
  }

  if (seats.size === 0) throw new SeatLayoutError('empty', 'This screening has no seats to choose from.')
  return { areas, seats, warnings }
}

const seatPageProblem = (path: string): SeatLayoutError | null =>
  path.startsWith('/error') ? new SeatLayoutError('api', 'Your booking session could not be started. Please choose your showtime again.') : null

/**
 * The existing MVC steps, in order, ending on the seat page. SIDE EFFECTS: sets the legacy booking cookie, and the seat page makes the
 * MVC server open and cancel a temporary Vista order. Flag-gated by the caller (env.liveMvcSeats).
 *  1. POST the booking entry form (cookie only). For VIP the server answers with the seat page straight away.
 *  2. Otherwise POST the category choice (strEdit=2); the server redirects to the seat page.
 */
export async function readSeatLayoutFromMvc(request: SeatLayoutRequest, options: { signal?: AbortSignal; fetcher?: typeof fetch } = {}): Promise<SeatLayout> {
  const selection = {
    cinemaId: request.cinemaId || defaultCinemaId,
    sessionId: request.sessionId,
    experience: request.experience ?? null,
    showDate: request.showDate ?? '',
    movieId: request.movieId ?? '',
    quantity: request.quantity ?? Number.NaN,
  }
  if (!request.categoryId || validateBookingSelection(selection).length > 0) {
    throw new SeatLayoutError('unavailable', 'Choose a showtime, ticket category and quantity first.')
  }
  const names = request.categoryName ? { [request.categoryId]: request.categoryName } : {}
  const common = { signal: options.signal, fetcher: options.fetcher, readBody: true }

  const entry = await submitMvcForm(movieInfoBookingRoute(selection.movieId), 'bookingInit', toBookingInitFields(selection), common)
  let page = entry
  if (entry.finalPath.replace(/\/$/, '') !== mvcRoutes.seatSelection) {
    page = await submitMvcForm(mvcRoutes.selectCategory, 'selectCategory', { strEdit: '2', strBookingCategory: request.categoryId, strDisplayCategory: request.categoryName ?? '' }, common)
  }
  const problem = seatPageProblem(page.finalPath)
  if (problem) throw problem
  return parseSeatPageHtml(page.html ?? '', names)
}
