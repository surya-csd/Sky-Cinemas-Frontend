import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import seatPlan from './seatLayout/__fixtures__/live-seat-plan-113289.json'
import ticketPrices from './seatLayout/__fixtures__/live-ticket-prices-113289.json'
import { parseSeatLayout } from './seatLayout/parse'
import { pricesByArea } from '@/api/seatPlanWs'
import type { BookingContext } from './types'

const hoisted = vi.hoisted(() => ({
  env: { seatPlanApi: true, mvcBookingHandoff: true, cinemaId: '0000000001', mvcBaseUrl: '' } as Record<string, unknown>,
  confirmViaMvc: vi.fn(async (..._args: unknown[]) => ({ status: 'handed-off' }) as { status: string; message?: string }),
  reset: vi.fn(),
  handedOff: vi.fn((_sessionId: string): unknown => null),
  fetchPlan: vi.fn(),
  params: '?seats=A-1,A-2&qty=2&cat=general',
  isVip: false,
  experience: 'STANDARD',
}))

vi.mock('@/config/env', () => ({ env: hoisted.env }))
vi.mock('@/api/seatPlanWs', async (original) => ({
  ...(await original<typeof import('@/api/seatPlanWs')>()),
  fetchSeatPlanLayout: (...args: unknown[]) => hoisted.fetchPlan(...args),
}))
vi.mock('@/api/queries', () => ({
  // The header avatar asks who is signed in; nobody is, in these tests.
  sessionQuery: { queryKey: ['session'], queryFn: async () => ({ isAuthenticated: false, displayName: null }) },
  categoriesQuery: (id: string) => ({
    queryKey: ['categories', id],
    queryFn: async () => [
      { id: '0000000001', name: 'Family' },
      { id: '0000000002', name: 'Bachelor' },
    ],
  }),
}))
vi.mock('./orchestration/useBookingFlow', () => ({ useBookingFlow: () => ({ confirmViaMvc: hoisted.confirmViaMvc, reset: hoisted.reset, handedOff: hoisted.handedOff }) }))
vi.mock('./useBookingContext', () => ({
  useBookingContext: () => ({
    context: {
      sessionId: '113289',
      movieId: '9999001580',
      date: '2026-12-22',
      title: 'AVENGERS: DOOMSDAY',
      posterUrl: '',
      rating: 'PG12',
      meta: '',
      startsAt: '2026-12-22T20:00:00',
      screen: null,
      experience: hoisted.experience,
      isVip: hoisted.isVip,
    } satisfies BookingContext,
    carried: {},
    isPending: false,
    params: new URLSearchParams(hoisted.params),
  }),
}))

const { default: SummaryPage } = await import('./SummaryPage')

const renderPage = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <SummaryPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )

beforeEach(() => {
  hoisted.env.mvcBookingHandoff = true
  hoisted.params = '?seats=A-1,A-2&qty=2&cat=general'
  hoisted.isVip = false
  hoisted.experience = 'STANDARD'
  hoisted.confirmViaMvc.mockReset()
  hoisted.confirmViaMvc.mockResolvedValue({ status: 'handed-off' })
  hoisted.reset.mockClear()
  hoisted.handedOff.mockReset()
  hoisted.handedOff.mockReturnValue(null)
  hoisted.fetchPlan.mockReset()
  hoisted.fetchPlan.mockImplementation(async () => parseSeatLayout(seatPlan, pricesByArea(ticketPrices)))
})
afterEach(() => vi.clearAllMocks())

describe('React booking confirmation step (handoff enabled)', () => {
  it('shows the movie, cinema, showtime, category, seats and ticket subtotal, and sends nothing on load', async () => {
    renderPage()
    expect(await screen.findByText('Ticket subtotal (2)')).toBeInTheDocument()
    expect(screen.getByText('AVENGERS: DOOMSDAY')).toBeInTheDocument()
    expect(screen.getByText(/Dalal Complex, Salmiya/)).toBeInTheDocument()
    expect(screen.getByText(/Tue 22 Dec/)).toBeInTheDocument()
    expect(screen.getByText('Ticket category').nextElementSibling).toHaveTextContent('General')
    expect(screen.getAllByRole('listitem', { name: '' }).map((item) => item.textContent).filter((text) => /^A[12]$/.test(text ?? ''))).toEqual(['A1', 'A2'])
    expect((await screen.findAllByText('7.00 KWD')).length).toBeGreaterThan(0)
    expect(hoisted.confirmViaMvc).not.toHaveBeenCalled()
  })

  it('states that the booking fee and final amount come from the server after the hold, and invents no total', async () => {
    renderPage()
    await screen.findByText('Ticket subtotal (2)')
    expect(screen.getByText(/booking fee and the final payable amount are confirmed by the server after your seats are held/i)).toBeInTheDocument()
    expect(screen.getByText('Added by the server')).toBeInTheDocument()
    expect(screen.getByText('Confirmed after seat hold')).toBeInTheDocument()
    expect(screen.queryByText(/^Pay /)).not.toBeInTheDocument()
  })

  it('prepares the handoff only after an explicit click on Continue, with the real seat values', async () => {
    renderPage()
    const button = await screen.findByRole('button', { name: 'Continue' })
    await waitFor(() => expect(button).toBeEnabled())
    expect(hoisted.confirmViaMvc).not.toHaveBeenCalled()
    fireEvent.click(button)
    await waitFor(() => expect(hoisted.confirmViaMvc).toHaveBeenCalledTimes(1))
    const choice = (hoisted.confirmViaMvc.mock.calls[0] as unknown as [{ selected: string[]; quantity: number; sessionId: string; categoryId: string; layout: { seats: Map<string, { seat: { passingValue?: string } }> } }])[0]
    expect(choice.selected).toEqual(['A-1', 'A-2'])
    expect(choice.quantity).toBe(2)
    expect(choice.sessionId).toBe('113289')
    expect(choice.categoryId).toBe('0000000002')
    expect(choice.selected.map((key) => choice.layout.seats.get(key)?.seat.passingValue)).toEqual(['0000000002|2|7|5|1', '0000000002|2|7|6|2'])
  })

  it('uses the number of seats chosen as the ticket quantity, with no quantity in the address', async () => {
    hoisted.params = '?seats=A-1&cat=general'
    renderPage()
    const button = await screen.findByRole('button', { name: 'Continue' })
    await waitFor(() => expect(button).toBeEnabled())
    fireEvent.click(button)
    await waitFor(() => expect(hoisted.confirmViaMvc).toHaveBeenCalledTimes(1))
    const choice = (hoisted.confirmViaMvc.mock.calls[0] as unknown as [{ selected: string[]; quantity: number }])[0]
    expect(choice.selected).toEqual(['A-1'])
    expect(choice.quantity).toBe(1)
  })

  it('keeps Continue disabled when no seat is chosen', async () => {
    hoisted.params = '?cat=general'
    renderPage()
    const button = await screen.findByRole('button', { name: 'Continue' })
    expect(button).toBeDisabled()
  })

  it('blocks Continue and warns when a chosen seat is no longer free', async () => {
    hoisted.params = '?seats=D-4,A-2&qty=2&cat=general' // D-4 is sold in the capture
    renderPage()
    expect(await screen.findByText(/no longer available/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled()
  })

  it('shows a handoff failure instead of leaving', async () => {
    hoisted.confirmViaMvc.mockResolvedValueOnce({ status: 'failed', message: 'The seats could not be sent.' })
    renderPage()
    const button = await screen.findByRole('button', { name: 'Continue' })
    await waitFor(() => expect(button).toBeEnabled())
    fireEvent.click(button)
    expect(await screen.findByText('The seats could not be sent.')).toBeInTheDocument()
  })
})

const clickContinue = async () => {
  const button = await screen.findByRole('button', { name: 'Continue' })
  await waitFor(() => expect(button).toBeEnabled())
  fireEvent.click(button)
}

const soldA1 = () => {
  const copy = structuredClone(seatPlan)
  for (const area of copy.SeatLayoutData.Areas) for (const row of area.Rows) for (const seat of row.Seats) if (row.PhysicalName === 'A' && seat.Id === '1') seat.Status = 1
  return parseSeatLayout(copy, pricesByArea(ticketPrices))
}

describe('fresh check and session start on Continue', () => {
  it('reads the seat plan again on click, then sends the entry details and the fresh seats', async () => {
    renderPage()
    await screen.findByText('Ticket subtotal (2)')
    const loads = hoisted.fetchPlan.mock.calls.length
    await clickContinue()
    await waitFor(() => expect(hoisted.confirmViaMvc).toHaveBeenCalledTimes(1))
    expect(hoisted.fetchPlan.mock.calls.length).toBe(loads + 1)
    const [choice, entry] = hoisted.confirmViaMvc.mock.calls[0] as unknown as [{ categoryId: string }, { selection: Record<string, unknown>; category: unknown }]
    expect(choice.categoryId).toBe('0000000002')
    expect(entry).toEqual({
      selection: { cinemaId: '0000000001', sessionId: '113289', experience: 'STANDARD', showDate: '2026-12-22', movieId: '9999001580', quantity: 2 },
      category: { id: '0000000002', name: 'Bachelor' },
    })
  })

  it('blocks the handoff and says so when a seat was taken since the page loaded', async () => {
    renderPage()
    await screen.findByText('Ticket subtotal (2)')
    hoisted.fetchPlan.mockImplementation(async () => soldA1())
    await clickContinue()
    expect(await screen.findByText(/A1 is no longer available/)).toBeInTheDocument()
    expect(hoisted.confirmViaMvc).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled()
  })

  it('does not hand off when the fresh check fails, and can be retried', async () => {
    renderPage()
    await screen.findByText('Ticket subtotal (2)')
    hoisted.fetchPlan.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    await clickContinue()
    expect(await screen.findByText('We could not check seat availability. Please try again.')).toBeInTheDocument()
    expect(hoisted.confirmViaMvc).not.toHaveBeenCalled()
    await clickContinue()
    await waitFor(() => expect(hoisted.confirmViaMvc).toHaveBeenCalledTimes(1))
  })

  it('shows a session-start failure from the flow and lets the visitor try again', async () => {
    hoisted.confirmViaMvc.mockResolvedValueOnce({ status: 'failed', message: 'Your booking session could not be started. Please choose your showtime again.' })
    renderPage()
    await clickContinue()
    expect(await screen.findByText(/booking session could not be started/)).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Continue' })).toBeEnabled())
  })

  it('uses the entry step only for VIP, with no category', async () => {
    hoisted.isVip = true
    hoisted.experience = 'VIP'
    hoisted.params = '?seats=A-1,A-2&qty=2&cat=general'
    renderPage()
    await clickContinue()
    await waitFor(() => expect(hoisted.confirmViaMvc).toHaveBeenCalledTimes(1))
    const entry = (hoisted.confirmViaMvc.mock.calls[0] as unknown as [unknown, { selection: { experience: string } }])[1]
    expect(entry.selection.experience).toBe('VIP')
  })

  it('posts exactly VIP for a VIP session even when the session layer called it VIIP', async () => {
    hoisted.isVip = true
    hoisted.experience = 'VIIP'
    renderPage()
    await clickContinue()
    await waitFor(() => expect(hoisted.confirmViaMvc).toHaveBeenCalledTimes(1))
    expect((hoisted.confirmViaMvc.mock.calls[0] as unknown as [unknown, { selection: { experience: string } }])[1].selection.experience).toBe('VIP')
  })

  it('leaves Continue disabled while the handoff runs, and re-enables it when the browser restores the page from its cache', async () => {
    renderPage()
    await clickContinue()
    expect(await screen.findByRole('button', { name: 'Checking seats…' })).toBeDisabled()
    const restore = (persisted: boolean) => {
      const event = new Event('pageshow')
      Object.defineProperty(event, 'persisted', { value: persisted })
      window.dispatchEvent(event)
    }
    restore(false) // a normal load is not a restore
    expect(hoisted.reset).not.toHaveBeenCalled()
    restore(true)
    await waitFor(() => expect(screen.getByRole('button', { name: 'Continue' })).toBeEnabled())
    expect(hoisted.reset).toHaveBeenCalledTimes(1)
  })
})

const heldRecord = { sessionId: '113289', categoryId: '0000000002', quantity: 2, seats: ['A-1', 'A-2'], phase: 'handed-off', heldAt: 1 }
const restore = () => {
  const event = new Event('pageshow')
  Object.defineProperty(event, 'persisted', { value: true })
  window.dispatchEvent(event)
}

describe('after the seats were handed to the booking server (no second hold)', () => {
  it('offers the booking page instead of Continue when a handoff is recorded, and sends nothing', async () => {
    hoisted.handedOff.mockReturnValue(heldRecord)
    renderPage()
    expect(await screen.findByText('Your seats are already being held')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Continue' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Continue your booking' })).toHaveAttribute('href', expect.stringContaining('/account?'))
    expect(hoisted.confirmViaMvc).not.toHaveBeenCalled()
    expect(hoisted.fetchPlan).toHaveBeenCalledTimes(1) // only the page-load read, no check, no handoff
  })

  it('keeps Continue blocked when the browser restores the page from its cache after a handoff', async () => {
    renderPage()
    await clickContinue()
    await waitFor(() => expect(hoisted.confirmViaMvc).toHaveBeenCalledTimes(1))
    hoisted.handedOff.mockReturnValue(heldRecord) // the flow saved the record when it handed off
    restore()
    expect(await screen.findByText('Your seats are already being held')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Continue' })).not.toBeInTheDocument()
    expect(hoisted.reset).not.toHaveBeenCalled()
    expect(hoisted.confirmViaMvc).toHaveBeenCalledTimes(1)
  })

  it('lets the visitor start over on purpose, and only then offers Continue again', async () => {
    hoisted.handedOff.mockReturnValue(heldRecord)
    renderPage()
    fireEvent.click(await screen.findByRole('button', { name: 'Start over with new seats' }))
    expect(hoisted.reset).toHaveBeenCalledTimes(1)
    expect(await screen.findByRole('button', { name: 'Continue' })).toBeInTheDocument()
  })
})

describe('what the page tells the customer about signing in', () => {
  it('keeps the next-step note short and holds no credentials', async () => {
    renderPage()
    await screen.findByText('Ticket subtotal (2)')
    expect(screen.getByText(/sign in \(or continue as a guest\) and pay securely/i)).toBeInTheDocument()
    expect(screen.queryByLabelText(/password/i)).not.toBeInTheDocument()
    expect(document.querySelector('input[type="password"]')).toBeNull()
    expect(window.localStorage.length).toBe(0)
    expect(window.sessionStorage.length).toBe(0)
  })
})

describe('with the handoff flag disabled', () => {
  it('never offers the handoff, even after clicking, and keeps the old contact form', async () => {
    hoisted.env.mvcBookingHandoff = false
    renderPage()
    await screen.findByText('Ticket subtotal (2)')
    expect(screen.queryByRole('button', { name: 'Continue' })).not.toBeInTheDocument()
    expect(screen.getByLabelText('Email for Ticket Receipt')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Continue to Payment/ }))
    expect(hoisted.confirmViaMvc).not.toHaveBeenCalled()
    expect(hoisted.fetchPlan.mock.calls.length).toBeLessThanOrEqual(1) // only the page-load price read, no check on click
  })
})
