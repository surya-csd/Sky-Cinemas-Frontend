import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { SeatsView } from '../SeatsView'
import type { BookingContext } from '../types'
import { emptyResponse, errorResponse, prices, standardLayout } from './__fixtures__/layouts'
import { loadSeatLayout } from './load'
import type { SeatLayoutState } from './load'
import { parseSeatLayout } from './parse'
import { SeatLayoutMap } from './SeatLayoutMap'
import { checkQuantity, isSelectable, priceLayoutOrder, reconcileSelection, selectSeat } from './selection'
import { SeatLayoutError } from './types'

const layout = parseSeatLayout(standardLayout, prices)

describe('parseSeatLayout', () => {
  it('builds areas, rows and seats with gaps at missing columns', () => {
    expect(layout.areas.map((a) => [a.description, a.price])).toEqual([['General', 3.5], ['Family', 5]])
    const rowA = layout.areas[0]?.rows[0]
    expect(rowA?.name).toBe('A')
    expect(rowA?.cells.map((c) => c?.number ?? null)).toEqual(['1', '2', null, '3', '4', '5'])
  })
  it('maps statuses and leaves undrawn ones as gaps', () => {
    const state = (key: string) => layout.seats.get(key)?.seat.state
    expect(state('A-1')).toBe('available')
    expect(state('A-5')).toBe('sold')
    expect(state('B-2')).toBe('blocked') // Broken
    expect(state('B-3')).toBe('blocked') // House
    expect(state('B-5')).toBe('available') // Reserved, as on the legacy site
    expect(layout.seats.has('B-4')).toBe(false) // Placeholder is not drawn
  })
  it('never invents a price', () => {
    expect(parseSeatLayout(standardLayout).areas.every((a) => a.price === null)).toBe(true)
  })
  it('reports an API error code with its description', () => {
    expect(() => parseSeatLayout(errorResponse)).toThrowError(expect.objectContaining({ kind: 'api', message: 'Session not found' }))
  })
  it('reports a layout with no drawable seats as empty', () => {
    expect(() => parseSeatLayout(emptyResponse)).toThrowError(expect.objectContaining({ kind: 'empty' }))
  })
  it.each([
    ['not an object', 'x', 'malformed'],
    ['Areas is not a list', { SeatLayoutData: { Areas: 'x' } }, 'malformed'],
    ['no areas', { SeatLayoutData: {} }, 'empty'],
    ['null layout', { SeatLayoutData: null }, 'empty'],
    ['only a seat without a column', { SeatLayoutData: { Areas: [{ AreaCategoryCode: 'c', Rows: [{ PhysicalName: 'A', Seats: [{ Id: '1', Status: 0 }] }] }] } }, 'empty'],
  ])('rejects an unusable response: %s', (_name, raw, kind) => {
    expect(() => parseSeatLayout(raw)).toThrowError(expect.objectContaining({ kind }))
  })
})

describe('selection', () => {
  it('selects and deselects a seat', () => {
    const on = selectSeat(layout, [], 'A-1', 2, 'general')
    expect(on).toEqual({ selected: ['A-1'] })
    expect(selectSeat(layout, on.selected, 'A-1', 2, 'general')).toEqual({ selected: [] })
  })
  it('refuses a pick beyond the quantity and drops nothing', () => {
    expect(selectSeat(layout, ['A-1', 'A-2'], 'A-3', 2, 'general')).toEqual({ selected: ['A-1', 'A-2'], rejected: 'quantity' })
  })
  it('still allows deselecting at the limit', () => {
    expect(selectSeat(layout, ['A-1', 'A-3'], 'A-1', 2, 'general').selected).toEqual(['A-3'])
  })
  it('ignores sold, blocked, unknown and wrong-category seats and says why', () => {
    expect(selectSeat(layout, [], 'A-5', 2, 'general').rejected).toBe('not_available')
    expect(selectSeat(layout, [], 'B-2', 2, 'general').rejected).toBe('not_available')
    expect(selectSeat(layout, [], 'Z-9', 2, 'general').rejected).toBe('unknown_seat')
    expect(selectSeat(layout, [], 'F-1', 2, 'general').rejected).toBe('other_category')
    expect(isSelectable(layout, 'F-1', 'family')).toBe(true)
    expect(isSelectable(layout, 'A-1', 'family')).toBe(false)
  })
  it('drops seats that are no longer free from an old link', () => {
    expect(reconcileSelection(layout, ['A-1', 'A-5', 'Q-1'], 'general')).toEqual({ kept: ['A-1'], droppedKeys: ['A-5', 'Q-1'], dropped: 2 })
  })
  it('validates the quantity', () => {
    expect(checkQuantity(['A-1'], 2)).toEqual({ complete: false, remaining: 1, excess: 0 })
    expect(checkQuantity(['A-1', 'A-2'], 2).complete).toBe(true)
  })
  it('prices by area and is unavailable when a price is missing', () => {
    expect(priceLayoutOrder(layout, ['A-1', 'A-2'])).toMatchObject({ status: 'priced', seatsTotal: 7 })
    expect(priceLayoutOrder(layout, ['F-1'])).toMatchObject({ status: 'priced', seatsTotal: 5 })
    expect(priceLayoutOrder(parseSeatLayout(standardLayout), ['A-1']).status).toBe('unavailable')
    expect(priceLayoutOrder(layout, ['Z-1']).status).toBe('unavailable')
  })
})

describe('loadSeatLayout', () => {
  const request = { sessionId: 's1' }
  it('is unavailable without a source', async () => {
    await expect(loadSeatLayout(null, request)).rejects.toMatchObject({ kind: 'unavailable' })
  })
  it('parses a successful response', async () => {
    expect((await loadSeatLayout(async () => standardLayout, request)).seats.size).toBeGreaterThan(0)
  })
  it('times out', async () => {
    await expect(loadSeatLayout(() => new Promise(() => undefined), request, { timeoutMs: 10 })).rejects.toMatchObject({ kind: 'timeout' })
  })
  it('turns a transport failure into an api error without leaking its text', async () => {
    const error = await loadSeatLayout(async () => { throw new Error('secret stack') }, request).catch((e) => e)
    expect(error).toBeInstanceOf(SeatLayoutError)
    expect(error).toMatchObject({ kind: 'api', message: 'The seat map could not be loaded.' })
  })
})

describe('SeatLayoutMap', () => {
  it('renders seats with their states and reports clicks', () => {
    const picked: string[] = []
    render(<SeatLayoutMap layout={layout} category="general" selected={['A-2']} zoom={1} onToggle={(k) => picked.push(k)} />)
    expect(screen.getByRole('button', { name: /General seat A1$/ })).toBeEnabled()
    expect(screen.getByRole('button', { name: /A2, selected$/ })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: /A5, booked/ })).toBeDisabled()
    expect(screen.getByRole('button', { name: /B2, not available/ })).toBeDisabled()
    expect(screen.getByRole('button', { name: /F1, different ticket category/ })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: /General seat A1$/ }))
    expect(picked).toEqual(['A-1'])
  })
})

describe('SeatsView with a layout', () => {
  const context: BookingContext = { sessionId: 's1', movieId: 'm1', date: '2026-12-21', title: 'Film', posterUrl: '', rating: 'PG', meta: '', startsAt: '2026-12-21T18:00:00', screen: null, experience: null, isVip: false }
  const show = (state: SeatLayoutState, selected: string[] = []) =>
    render(
      <MemoryRouter>
        <SeatsView context={context} plan={null} layout={state} quantity={2} selected={selected} onSelect={() => undefined} back="/" next="/next" />
      </MemoryRouter>,
    )
  it('shows loading', () => {
    show({ status: 'loading' })
    expect(screen.getByRole('status', { name: 'Loading seat map' })).toBeInTheDocument()
    // The summary shows its own placeholder, with no seats to pick.
    expect(screen.getByRole('status', { name: 'Loading booking summary' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Seat [A-Z]/ })).toBeNull()
  })
  it('shows a timeout with retry', () => {
    let retried = 0
    show({ status: 'error', kind: 'timeout', message: 'slow', retry: () => retried++ })
    fireEvent.click(screen.getByRole('button', { name: /try again/i }))
    expect(retried).toBe(1)
    expect(screen.getByText('Seat map timed out')).toBeInTheDocument()
  })
  it('shows the unavailable state without a retry', () => {
    show({ status: 'error', kind: 'unavailable', message: '', retry: () => undefined })
    expect(screen.getByText('Seat map unavailable')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /try again/i })).toBeNull()
  })
  it('refuses an 11th seat and allows it again after one is removed', () => {
    const ten = [...Array.from({ length: 9 }, (_, i) => `X-${i + 1}`), 'A-3']
    expect(selectSeat(layout, ten, 'A-1', 10, 'general').rejected).toBe('quantity')
    expect(selectSeat(layout, ten, 'A-3', 10, 'general').selected).toHaveLength(9)
    expect(selectSeat(layout, ten.slice(1), 'A-1', 10, 'general').rejected).toBeUndefined()
  })
  it('keeps price, chips and the quantity message in step with the selection', () => {
    show({ status: 'ready', layout }, ['A-1'])
    const summary = within(screen.getByLabelText('Booking summary'))
    expect(summary.getByText('TOTAL PAYABLE')).toBeInTheDocument()
    expect(summary.getByText('3.50 KWD')).toBeInTheDocument()
    expect(summary.getByText('Final amount based on your selected seats.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Selected Seats: 1/ })).toBeInTheDocument()
    expect(screen.queryByText(/more seat to continue/)).toBeNull()
  })
})
