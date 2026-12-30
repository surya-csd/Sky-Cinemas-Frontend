import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/api/errors'
import type { BookingContext } from './types'

const payment = {
  movie: 'AVENGERS: DOOMSDAY', rating: 'PG12', posterUrl: '', date: '22 Dec 2026', time: '12:30 AM', category: 'Bachelor', quantity: '01', seats: 'A7',
  amount: '3.50', food: [{ name: 'Popcorn', quantity: '2', price: '3.00' }], foodTotal: '3.00', grandTotal: '6.50', secondsLeft: 120,
  methods: { knet: true, credit: true, prepaid: false }, walletOnly: false, hasWallet: false,
}
const hoisted = vi.hoisted(() => ({
  env: { mvcBookingHandoff: true, mvcBaseUrl: '' } as Record<string, unknown>,
  load: vi.fn(async (..._a: unknown[]): Promise<unknown> => ({})),
  cancel: vi.fn(async (..._a: unknown[]): Promise<unknown> => ({ cancelled: true })),
  start: vi.fn(),
}))
vi.mock('@/config/env', () => ({ env: hoisted.env }))
vi.mock('@/api/mvc/paymentPage', () => ({
  loadLivePayment: (...a: unknown[]) => hoisted.load(...a),
  cancelLivePayment: (...a: unknown[]) => hoisted.cancel(...a),
  startPayment: (...a: unknown[]) => hoisted.start(...a),
}))
vi.mock('./useBookingContext', () => ({
  useBookingContext: () => ({
    context: { sessionId: '113300', movieId: '9999001580', date: '2026-12-22', title: 'AVENGERS: DOOMSDAY', posterUrl: '', rating: 'PG12', meta: '', startsAt: '2026-12-22T00:30:00', screen: null, experience: 'STANDARD', isVip: false } satisfies BookingContext,
    carried: {},
    isPending: false,
    params: new URLSearchParams('?seats=A-7'),
  }),
}))

const { default: PaymentPage } = await import('./PaymentPage')
const renderPage = () => render(<MemoryRouter><PaymentPage /></MemoryRouter>)

beforeEach(() => {
  vi.clearAllMocks()
  hoisted.env.mvcBookingHandoff = true
  hoisted.load.mockResolvedValue(payment)
  hoisted.cancel.mockResolvedValue({ cancelled: true })
})
afterEach(() => vi.useRealTimers())

describe('live payment page', () => {
  it('shows exactly what the server printed, and totals nothing itself', async () => {
    renderPage()
    expect(await screen.findByText('Order Summary', { exact: false })).toBeInTheDocument()
    expect(screen.getByText('6.50 KWD')).toBeInTheDocument()
    expect(screen.getByText('3.50 KWD')).toBeInTheDocument()
    expect(screen.getByText(/Seats: A7/)).toBeInTheDocument()
    expect(screen.getByText(/Popcorn × 2/)).toBeInTheDocument()
    expect(screen.getByText('2:00')).toBeInTheDocument()
  })

  it('Make Payment needs the terms, then posts the chosen method to the server', async () => {
    renderPage()
    const pay = await screen.findByRole('button', { name: 'Make Payment' })
    expect(pay).toBeDisabled()
    fireEvent.click(screen.getByRole('checkbox'))
    fireEvent.click(screen.getByRole('radio', { name: /Credit Card/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Make Payment' }))
    expect(hoisted.start).toHaveBeenCalledWith('credit', 120)
    fireEvent.click(screen.getByRole('button', { name: /Redirecting/ }))
    expect(hoisted.start).toHaveBeenCalledTimes(1)
  })

  it('defaults to KNET', async () => {
    renderPage()
    await screen.findByRole('button', { name: 'Make Payment' })
    fireEvent.click(screen.getByRole('checkbox'))
    fireEvent.click(screen.getByRole('button', { name: 'Make Payment' }))
    expect(hoisted.start).toHaveBeenCalledWith('knet', 120)
  })

  it('Cancel asks the server and says cancelled only when it is proved', async () => {
    renderPage()
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel booking' }))
    expect(await screen.findByText(/booking was cancelled/)).toBeInTheDocument()
    expect(hoisted.cancel).toHaveBeenCalledTimes(1)
  })

  it('Cancel that the server did not confirm keeps the page and says so', async () => {
    hoisted.cancel.mockResolvedValue({ cancelled: false })
    renderPage()
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel booking' }))
    expect(await screen.findByText(/could not confirm the cancellation/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Make Payment' })).toBeInTheDocument()
  })

  it('an expired session shows the server-derived message and a way back', async () => {
    hoisted.load.mockRejectedValue(new ApiError('Your booking session has expired. Please choose your showtime and seats again.', 200, 'session_expired'))
    renderPage()
    expect(await screen.findByText(/session has expired/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Choose seats again' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Make Payment' })).not.toBeInTheDocument()
  })

  it('at zero the server is asked to cancel and the visitor is told the session expired', async () => {
    hoisted.load.mockResolvedValue({ ...payment, secondsLeft: 1 })
    renderPage()
    await screen.findByRole('button', { name: 'Make Payment' })
    await waitFor(() => expect(hoisted.cancel).toHaveBeenCalledTimes(1), { timeout: 3000 })
    expect(await screen.findByText(/session expired/)).toBeInTheDocument()
  })

  it('wallet-only bookings cannot be paid here', async () => {
    hoisted.load.mockResolvedValue({ ...payment, walletOnly: true, methods: { knet: false, credit: false, prepaid: false } })
    renderPage()
    expect(await screen.findByText('Wallet payment is not available online yet')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('checkbox'))
    expect(screen.getByRole('button', { name: 'Make Payment' })).toBeDisabled()
    expect(screen.queryByText(/classic/i)).not.toBeInTheDocument()
  })

  it('with the flag off it stays the disabled prototype and never calls the server', async () => {
    hoisted.env.mvcBookingHandoff = false
    renderPage()
    expect(await screen.findByText('Online payment is not available')).toBeInTheDocument()
    expect(hoisted.load).not.toHaveBeenCalled()
  })
})
