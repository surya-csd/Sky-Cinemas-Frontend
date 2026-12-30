import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'

const hoisted = vi.hoisted(() => ({ load: vi.fn(async (..._a: unknown[]): Promise<unknown> => null) }))
vi.mock('@/config/env', () => ({ env: { mvcBaseUrl: '' } }))
vi.mock('@/api/mvc/paymentResult', async (original) => ({ ...(await original<typeof import('@/api/mvc/paymentResult')>()), loadFailureDetails: (...a: unknown[]) => hoisted.load(...a) }))
const { default: PaymentFailedPage } = await import('./PaymentFailedPage')
const renderAt = (query: string) => render(<MemoryRouter initialEntries={[`/booking/payment-failed${query}`]}><PaymentFailedPage /></MemoryRouter>)

describe('payment failed page', () => {
  it('shows the server record for a cancelled payment, and no success claim', async () => {
    hoisted.load.mockResolvedValue({ amount: '2.00', result: 'CANCELED', trackId: '4096', paymentId: '1', transactionId: '0', referenceId: '', notice: '' })
    renderAt('?type=payment&id=ed6WwD5SWUc%3D')
    expect(await screen.findByText('Your payment was not completed')).toBeInTheDocument()
    expect(await screen.findByText('CANCELED')).toBeInTheDocument()
    expect(screen.getByText('2.00 KWD')).toBeInTheDocument()
    expect(screen.queryByText('Transaction ID')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Choose a showtime' })).toBeInTheDocument()
    expect(hoisted.load).toHaveBeenCalledWith('payment', 'ed6WwD5SWUc=', expect.anything())
  })
  it('a cancelled payment that the server filed as a booking failure still reads as not completed', async () => {
    hoisted.load.mockResolvedValue({ amount: '2.00', result: 'CANCELED', trackId: '4', paymentId: '1', transactionId: '', referenceId: '', notice: 'Please wait for another 10 mins,We will recheck your booking and confirm through email.' })
    renderAt('?type=booking&id=HlSL5jhbm7A%3D')
    expect(await screen.findByText('Your payment was not completed')).toBeInTheDocument()
    expect(await screen.findByText(/Please wait for another 10 mins/)).toBeInTheDocument()
  })
  it('a paid-but-not-completed booking tells the customer to keep the references', async () => {
    hoisted.load.mockResolvedValue({ amount: '2.00', result: 'CAPTURED', trackId: '4096', paymentId: '1', transactionId: '7', referenceId: '9', notice: '' })
    renderAt('?type=booking&id=ed6WwD5SWUc%3D')
    expect(await screen.findByText('Your booking could not be completed')).toBeInTheDocument()
    expect(await screen.findByText(/contact SKY Cinemas/)).toBeInTheDocument()
  })
  it('without an id it shows the message and does not call the server', () => {
    hoisted.load.mockClear()
    renderAt('')
    expect(screen.getByText('Your payment was not completed')).toBeInTheDocument()
    expect(hoisted.load).not.toHaveBeenCalled()
  })
})
