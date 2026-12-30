import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { SeatsView } from '../SeatsView'
import type { BookingContext } from '../types'
import { bigTheatre, fullTheatre, messyTheatre } from './__fixtures__/theatre'
import { isLegacyAccessibleSeat } from './legacyNotes'
import { parseSeatLayout } from './parse'
import { SeatLayoutMap } from './SeatLayoutMap'
import { SeatLegend } from './SeatLegend'
import { checkQuantity, countSelectable, describeSelection, selectSeat } from './selection'

const prices = { '0000000002': 3.5, '0000000001': 5 }
const get = (layout: ReturnType<typeof parseSeatLayout>, key: string) => layout.seats.get(key)?.seat

describe('mapper: complete response', () => {
  const layout = parseSeatLayout(fullTheatre, prices)
  it('keeps the screen, boundaries, categories and area metadata', () => {
    expect(layout.screen).toEqual({ start: 20, width: 60, boundary: { left: 0, right: 100, top: 0 } })
    expect(layout.areaCategories).toEqual([
      expect.objectContaining({ code: '0000000002', seatsToAllocate: 2, isInSeatDeliveryEnabled: false }),
      expect.objectContaining({ code: '0000000001', selectedSeats: [], isInSeatDeliveryEnabled: true }),
    ])
    expect(layout.areas[0]).toMatchObject({ descriptionAlt: 'عام', hasSofaSeating: false, bounds: { left: 10, top: 20, width: null, height: 30 }, columnCount: 4 })
    expect(layout.areas[1]?.hasSofaSeating).toBe(true)
  })
  it('keeps per-seat backend values and reads styles by number or name', () => {
    expect(get(layout, 'A-2')).toMatchObject({ style: 'SofaLeft', group: '2,3', status: 0, statusName: 'Empty', column: 1, areaNumber: 1 })
    expect(get(layout, 'A-3')?.style).toBe('SofaRight')
    expect(get(layout, 'A-1')?.group).toBeNull()
  })
  it('maps statuses with their evidence and leaves Placeholder out', () => {
    expect(get(layout, 'B-1')?.state).toBe('sold')
    expect(get(layout, 'B-2')).toMatchObject({ state: 'blocked', statusName: 'Special' })
    expect(get(layout, 'B-3')).toMatchObject({ state: 'blocked', statusName: 'Companion' })
    expect(get(layout, 'F-2')?.state).toBe('sold') // status given by name
  })
  it('accepts numeric ids and prices areas by category', () => {
    expect(layout.seats.has('A-8')).toBe(true)
    expect(layout.areas.map((a) => a.price)).toEqual([3.5, 5])
  })
  it('has no warnings for a consistent response except the seat count', () => {
    expect(layout.warnings).toEqual(['Area 1 says 5 seats but 7 were drawn.'])
  })
})

describe('mapper: messy response never fails the layout', () => {
  const layout = parseSeatLayout(messyTheatre)
  const warnings = (layout.warnings ?? []).join('\n')
  it('makes an unknown status unavailable and keeps its number', () => {
    expect(get(layout, 'A-2')).toMatchObject({ state: 'unknown', status: 42, statusName: null })
    expect(selectSeat(layout, [], 'A-2', 2, 'general').rejected).toBe('not_available')
  })
  it('skips seats with invalid coordinates or ids, and says so', () => {
    for (const key of ['A-3', 'A-4', 'A-6']) expect(layout.seats.has(key)).toBe(false)
    expect(warnings).toMatch(/no valid ColumnIndex/)
    expect(warnings).toMatch(/no Id/)
    expect(get(layout, 'A-7')?.column).toBe(6)
  })
  it('distrusts duplicate seat names and duplicate places', () => {
    expect(get(layout, 'B-1')?.state).toBe('unknown')
    expect(get(layout, 'B-2')?.state).toBe('unknown')
    expect(get(layout, 'B-3')).toBeUndefined()
    expect(warnings).toMatch(/Seat B-1 appears more than once/)
  })
  it('skips nameless rows and rows without seats, and keeps the area', () => {
    expect(layout.areas[0]?.rows.map((r) => r.name)).toEqual(['A', 'B'])
    expect(warnings).toMatch(/no PhysicalName/)
  })
  it('keeps an area with no category code but never lets its seats be chosen', () => {
    expect(get(layout, 'X-1')).toBeDefined()
    expect(selectSeat(layout, [], 'X-1', 1, 'general').rejected).toBe('other_category')
    expect(selectSeat(layout, [], 'X-1', 1, 'family').rejected).toBe('other_category')
    expect(warnings).toMatch(/no AreaCategoryCode/)
  })
  it('reports category and count mismatches, null rows and non-area entries', () => {
    expect(warnings).toMatch(/category 0000000099, which is not in AreaCategories/)
    expect(warnings).toMatch(/Area 1 says 99 seats/)
    expect(warnings).toMatch(/Area 3 has no rows/)
    expect(warnings).toMatch(/not an object and was skipped/)
  })
  it('handles a large layout', () => {
    const big = parseSeatLayout(bigTheatre(40, 60))
    expect(big.seats.size).toBe(2400)
  })
})

describe('selection helpers', () => {
  const layout = parseSeatLayout(fullTheatre, prices)
  it('counts what could be chosen per category', () => {
    expect(countSelectable(layout, 'general')).toBe(4)
    expect(countSelectable(layout, 'family')).toBe(1)
  })
  it('groups the selection by area with its price', () => {
    const groups = describeSelection(layout, ['A-1', 'F-1', 'A-8'])
    expect(groups.map((g) => [g.area.description, g.seats, g.area.price])).toEqual([['General', ['A-1', 'A-8'], 3.5], ['Family', ['F-1'], 5]])
  })
  it('reports a surplus after the quantity falls instead of dropping seats', () => {
    expect(checkQuantity(['A-1', 'A-8', 'A-2'], 2)).toEqual({ complete: false, remaining: 0, excess: 1 })
  })
  it('does not select twice', () => {
    const once = selectSeat(layout, [], 'A-1', 3, 'general').selected
    expect(selectSeat(layout, once, 'A-1', 3, 'general').selected).toEqual([])
  })
})

describe('SeatLayoutMap', () => {
  const layout = parseSeatLayout(fullTheatre, prices)
  const show = (selected: string[] = [], onToggle = vi.fn(), screen?: string) =>
    render(<SeatLayoutMap layout={layout} category="general" selected={selected} zoom={1} onToggle={onToggle} screenName={screen} />)

  it('keeps gaps at their column and marks the placeholder-free row', () => {
    show()
    const row = document.querySelector('[data-row="B"]') as HTMLElement
    expect(within(row).getAllByRole('button')).toHaveLength(3)
    expect(row.querySelectorAll('[aria-hidden="true"]').length).toBeGreaterThan(2)
  })
  it('exposes each state to assistive technology', () => {
    show(['A-1'])
    expect(screen.getByRole('button', { name: /General seat A1, selected/ })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: /B1, booked/ })).toBeDisabled()
    expect(screen.getByRole('button', { name: /B2, not available/ })).toBeDisabled()
    expect(screen.getByRole('button', { name: /F1, different ticket category/ })).toBeDisabled()
    expect(screen.getByText('Not part of the selected ticket category')).toBeInTheDocument()
  })
  it('moves focus with the arrow keys over enabled seats only', () => {
    show()
    const a1 = screen.getByRole('button', { name: /General seat A1$/ })
    a1.focus()
    fireEvent.keyDown(a1, { key: 'ArrowRight' })
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /General seat A2$/ }))
    fireEvent.keyDown(document.activeElement as Element, { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(a1)
    fireEvent.keyDown(a1, { key: 'ArrowDown' }) // row B has no enabled seat; stays put
    expect(document.activeElement).toBe(a1)
  })
  it('selects with the keyboard and the pointer through the same handler', () => {
    const onToggle = vi.fn()
    show([], onToggle)
    fireEvent.click(screen.getByRole('button', { name: /General seat A8$/ }))
    expect(onToggle).toHaveBeenCalledWith('A-8')
  })
  it('labels a legacy accessible seat only while it is available and never changes its state', () => {
    expect(isLegacyAccessibleSeat('Cinema 6', 'A', '8')).toBe(true)
    expect(isLegacyAccessibleSeat('Cinema 6', 'A', '9')).toBe(false)
    show([], vi.fn(), 'Cinema 6')
    expect(screen.getByRole('button', { name: /A8, accessible seat/ })).toBeEnabled()
  })
})

describe('SeatLegend', () => {
  it('lists only states present in the layout', () => {
    const all = render(<SeatLegend layout={parseSeatLayout(fullTheatre)} />)
    expect(all.getByText('Booked')).toBeInTheDocument()
    expect(all.getByText('Not available')).toBeInTheDocument()
    all.unmount()
    const few = render(<SeatLegend layout={parseSeatLayout(bigTheatre(1, 2))} />)
    expect(few.queryByText('Booked')).toBeNull()
    expect(few.queryByText('Not available')).toBeNull()
    expect(few.getByText('Selected')).toBeInTheDocument()
  })
})

describe('SeatsView seat rules', () => {
  const layout = parseSeatLayout(fullTheatre, prices)
  const context: BookingContext = { sessionId: 's1', movieId: 'm1', date: '2026-12-22', title: 'Film', posterUrl: '', rating: 'PG', meta: '', startsAt: '2026-12-22T18:00:00', screen: null, experience: null, isVip: false }
  const show = (selected: string[], quantity: number, category: 'general' | 'family' = 'general', onSelect = vi.fn()) =>
    render(
      <MemoryRouter>
        <SeatsView context={context} plan={null} layout={{ status: 'ready', layout }} quantity={quantity} selected={selected} category={category} onSelect={onSelect} back="/" next="/next" />
      </MemoryRouter>,
    )

  it('explains a refused pick at the limit and keeps the selection', () => {
    const onSelect = vi.fn()
    show(['A-1', 'A-2'], 2, 'general', onSelect)
    fireEvent.click(screen.getByRole('button', { name: /General seat A8$/ }))
    expect(onSelect).not.toHaveBeenCalled()
    expect(screen.getByText(/You can book up to 2 seats at a time/)).toBeInTheDocument()
  })
  it('explains a surplus after the quantity was lowered', () => {
    show(['A-1', 'A-2', 'A-8'], 2)
    expect(screen.getByText(/3 seats are selected, but a booking can hold at most 2. Remove 1 seat/)).toBeInTheDocument()
  })
  it('summarises the chosen area and price', () => {
    show(['A-1', 'A-2'], 2)
    const list = screen.getByRole('list', { name: 'Selected areas' })
    expect(list).toHaveTextContent('General: A1, A2')
    expect(list).toHaveTextContent('3.50 KWD each')
  })
})
