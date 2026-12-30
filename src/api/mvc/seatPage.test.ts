// MOCKED: HTML is built in the exact shape BookNowController.LoadSeatData writes. No request reaches the real site.
import { describe, expect, it, vi } from 'vitest'
import { SeatLayoutError } from '@/features/booking/seatLayout/types'
import { parseSeatPageHtml, readSeatLayoutFromMvc } from './seatPage'

const gap = "<li class='no-seat'>&nbsp;</li>"
const sold = (id: string, row: string) => `<li class='sold-seat' data-row='${row}'><span>${id}</span></li>`
const free = (code: string, area: number, rowIndex: number, col: number, id: string, row: string, price: string, cls = 'family-seat') =>
  `<li id='td_${code}|${area}|${rowIndex}|${col}|${id}' class='${cls} available' value='0' style='cursor: pointer;' onclick='getvalue("${code}|${area}|${rowIndex}|${col}|${id}",this.id,"${row}${id}","${code}","${price}")' data-row='${row}'><span>${id}</span></li>`
const other = (id: string) => `<li class='bachelor-seat'><span>${id}</span></li>`
const row = (name: string, items: string[], top = false) =>
  `<ul${top ? " style='margin-top: 20px;'" : ''} data-row='${name}'><li class='alpha-seat'>${name}</li>${items.join('')}<li class='alpha-seat'>${name}</li></ul>`

const page = (body: string) => `<html><body><div id="x"><section class='col-lg-12 select-your-seat'><h5>Select your Seats</h5><div class='inner-tableseat'><div class='outer-tableseat'><section class='select-seat'>${body}</section></div></div></section></div></body></html>`

export const seatPageHtml = page(
  row('B', [free('0000000002', 1, 1, 0, '1', 'B', '3.5'), gap, sold('3', 'B'), free('0000000002', 1, 1, 3, '4', 'B', '3.5')], true) +
    row('A', [free('0000000002', 1, 0, 0, '1', 'A', '3.5'), free('0000000002', 1, 0, 1, '2', 'A', '3.5')]) +
    `<section class='bach-seat'>${row('F', [other('1'), other('2')], true)}</section>`,
)

const wrap = (html: string, url: string, redirected = true) => ({ status: 200, url, redirected, text: async () => html }) as unknown as Response

describe('parseSeatPageHtml', () => {
  const layout = parseSeatPageHtml(seatPageHtml, { '0000000002': 'Bachelor' })
  it('builds areas, rows and cells in column order with gaps', () => {
    expect(layout.areas).toHaveLength(2)
    expect(layout.areas[0]?.rows.map((r) => r.name)).toEqual(['B', 'A'])
    expect(layout.areas[0]?.rows[0]?.cells.map((c) => c?.number ?? null)).toEqual(['1', null, '3', '4'])
  })
  it('reads category, name and price from the selectable seats', () => {
    expect(layout.areas[0]).toMatchObject({ categoryCode: '0000000002', description: 'Bachelor', price: 3.5 })
  })
  it('maps available, sold and other-category seats', () => {
    expect(layout.seats.get('B-1')?.seat).toMatchObject({ state: 'available', passingValue: '#0000000002|1|1|0|1', column: 0 })
    expect(layout.seats.get('B-3')?.seat.state).toBe('sold')
    expect(layout.seats.get('F-1')?.seat.state).toBe('unknown')
  })
  it('leaves an other-category area without a code so it can never be chosen', () => {
    expect(layout.areas[1]?.categoryCode).toBe('')
  })
  it('reports the legacy sold-out and connection messages', () => {
    expect(() => parseSeatPageHtml("<section><h4 class='text-center' style='color:red'>Seats  Sold  Out</h4></section>")).toThrowError(expect.objectContaining({ kind: 'empty' }))
    expect(() => parseSeatPageHtml("<h4>We are unable to connect to the cinema. Please try again after some time.</h4>")).toThrowError(expect.objectContaining({ kind: 'api' }))
    expect(() => parseSeatPageHtml('<html></html>')).toThrowError(SeatLayoutError)
  })
  it('distrusts duplicate seat names and skips unnamed seats', () => {
    const html = page(row('A', [free('c', 1, 0, 0, '1', 'A', '1'), free('c', 1, 0, 1, '1', 'A', '1'), "<li class='sold-seat'><span></span></li>"]))
    const result = parseSeatPageHtml(html)
    expect(result.seats.get('A-1')?.seat.state).toBe('unknown')
    expect(result.warnings?.join('\n')).toMatch(/appears more than once/)
  })
})

describe('readSeatLayoutFromMvc (mocked fetch)', () => {
  const request = { sessionId: '113262', categoryId: '0000000002', categoryName: 'Bachelor', quantity: 2, movieId: '9999001580', showDate: '2026-12-22', experience: 'STANDARD' }

  it('posts the entry form, then the category, and parses the seat page', async () => {
    const calls: { url: string; body: string }[] = []
    const fetcher = vi.fn(async (url: string, init?: RequestInit) => {
      calls.push({ url, body: String(init?.body) })
      return calls.length === 1 ? wrap('<html>categories</html>', 'http://x/book-now/select-category') : wrap(seatPageHtml, 'http://x/book-now/select-category/seat-selection')
    }) as unknown as typeof fetch
    const layout = await readSeatLayoutFromMvc(request, { fetcher })
    expect(layout.seats.size).toBeGreaterThan(0)
    expect(calls.map((c) => c.url)).toEqual(['/movie-information/date-time-quantity/m/9999001580/NowShowing', '/book-now/select-category'])
    expect(new URLSearchParams(calls[0]?.body).get('strBookingSession')).toBe('113262')
    expect(new URLSearchParams(calls[1]?.body).get('strEdit')).toBe('2')
    expect(new URLSearchParams(calls[1]?.body).get('strBookingCategory')).toBe('0000000002')
  })
  it('skips the category step when the server goes straight to the seat page (VIP)', async () => {
    const fetcher = vi.fn(async () => wrap(seatPageHtml, 'http://x/book-now/select-category/seat-selection')) as unknown as typeof fetch
    await readSeatLayoutFromMvc({ ...request, experience: 'VIP' }, { fetcher })
    expect(fetcher).toHaveBeenCalledTimes(1)
  })
  it('calls nothing when the request is incomplete', async () => {
    const fetcher = vi.fn() as unknown as typeof fetch
    await expect(readSeatLayoutFromMvc({ ...request, experience: null }, { fetcher })).rejects.toMatchObject({ kind: 'unavailable' })
    await expect(readSeatLayoutFromMvc({ ...request, categoryId: undefined }, { fetcher })).rejects.toMatchObject({ kind: 'unavailable' })
    expect(fetcher).not.toHaveBeenCalled()
  })
  it('turns the legacy session-failure redirect into an error', async () => {
    const fetcher = vi.fn(async () => wrap('<html></html>', 'http://x/error/sessionfail')) as unknown as typeof fetch
    await expect(readSeatLayoutFromMvc(request, { fetcher })).rejects.toMatchObject({ code: 'session_expired' })
  })
})
