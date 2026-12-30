import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { BookingContext } from './types'

const hoisted = vi.hoisted(() => ({
  env: { mvcBookingHandoff: true, mvcBaseUrl: '' } as Record<string, unknown>,
  handedOff: vi.fn((_id: string): unknown => ({ sessionId: '113289' })),
  leave: vi.fn(),
  guest: vi.fn(async (..._a: unknown[]): Promise<unknown> => ({ ok: true })),
  login: vi.fn(async (..._a: unknown[]): Promise<unknown> => ({ ok: true })),
  register: vi.fn(async (..._a: unknown[]): Promise<unknown> => ({ ok: true })),
  next: vi.fn((): unknown => ({ kind: 'mvc', url: '/book-now/login' })),
  forgot: vi.fn(async (..._a: unknown[]): Promise<unknown> => ({ ok: true, message: 'Password Sent Successfully.' })),
}))

vi.mock('@/config/env', () => ({ env: hoisted.env }))
vi.mock('@/api/mvc/leave', () => ({ leaveToMvc: (url: string) => hoisted.leave(url) }))
vi.mock('@/api/mvc/account', async (original) => ({
  ...(await original<typeof import('@/api/mvc/account')>()),
  loginGuest: (...a: unknown[]) => hoisted.guest(...a),
  loginRegistered: (...a: unknown[]) => hoisted.login(...a),
  registerAccount: (...a: unknown[]) => hoisted.register(...a),
  requestPasswordEmail: (...a: unknown[]) => hoisted.forgot(...a),
  resolveNextStep: async () => hoisted.next(),
}))
vi.mock('./orchestration/useBookingFlow', () => ({ useBookingFlow: () => ({ handedOff: hoisted.handedOff }) }))
vi.mock('./useBookingContext', () => ({
  useBookingContext: () => ({
    context: { sessionId: '113289', movieId: '9999001580', date: '2026-12-22', title: 'AVENGERS: DOOMSDAY', posterUrl: '', rating: 'PG12', meta: '', startsAt: '2026-12-22T20:00:00', screen: null, experience: 'STANDARD', isVip: false } satisfies BookingContext,
    carried: {},
    isPending: false,
    params: new URLSearchParams('?seats=A-1,A-2&qty=2'),
  }),
}))

const { default: AccountPage } = await import('./AccountPage')
const booking = btoa('x'.padEnd(48, '.'))
const clearCookies = () => document.cookie.split(';').forEach((c) => (document.cookie = `${c.split('=')[0]?.trim()}=; expires=Thu, 01 Jan 1970 00:00:00 GMT`))
const renderPage = () => render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><AccountPage /></MemoryRouter></QueryClientProvider>)
const type = (label: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })

beforeEach(() => {
  vi.clearAllMocks()
  hoisted.env.mvcBookingHandoff = true
  hoisted.handedOff.mockReturnValue({ sessionId: '113289' })
  document.cookie = `ckBookingInfo=${booking}`
})
afterEach(clearCookies)

describe('sign-in step', () => {
  it('shows validation messages and posts nothing for an empty guest form', () => {
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Continue as guest' }))
    expect(screen.getByText('Please enter the name')).toBeInTheDocument()
    expect(hoisted.guest).not.toHaveBeenCalled()
  })

  it('guest login success leaves for the server own /book-now/login', async () => {
    renderPage()
    type('Name', 'Asha')
    type('Email ID', 'asha@example.com')
    type('Mobile number', '55512345')
    fireEvent.click(screen.getByRole('button', { name: 'Continue as guest' }))
    await waitFor(() => expect(hoisted.leave).toHaveBeenCalledWith('/book-now/login'))
    expect(hoisted.guest).toHaveBeenCalledTimes(1)
  })

  it('shows the server message on failure and stays on the page', async () => {
    hoisted.login.mockResolvedValueOnce({ ok: false, kind: 'rejected', message: 'Invalid Email or Password.' })
    renderPage()
    fireEvent.click(screen.getByRole('tab', { name: 'Registered user' }))
    type('Email ID', 'a@b.com')
    type('Password', 'bad')
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByText('Invalid Email or Password.')).toBeInTheDocument()
    expect(hoisted.leave).not.toHaveBeenCalled()
  })

  it('blocks a double submit while a request is running', async () => {
    let finish: (v: unknown) => void = () => {}
    hoisted.guest.mockImplementationOnce(() => new Promise((resolve) => (finish = resolve)))
    renderPage()
    type('Name', 'Asha')
    type('Email ID', 'asha@example.com')
    type('Mobile number', '55512345')
    const form = screen.getByRole('button', { name: 'Continue as guest' }).closest('form')!
    fireEvent.submit(form)
    fireEvent.submit(form)
    expect(hoisted.guest).toHaveBeenCalledTimes(1)
    finish({ ok: true })
    await waitFor(() => expect(hoisted.leave).toHaveBeenCalledTimes(1))
  })

  it('forgot password shows the server answer', async () => {
    renderPage()
    fireEvent.click(screen.getByRole('tab', { name: 'Registered user' }))
    type('Email ID', 'a@b.com')
    fireEvent.click(screen.getByRole('button', { name: 'Forgot Password?' }))
    expect(await screen.findByText('Password Sent Successfully.')).toBeInTheDocument()
  })

  it('offers only guest login and registered sign-in, never sign-up', () => {
    renderPage()
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['Guest login', 'Registered user'])
    expect(screen.queryByText(/create account|sign up/i)).not.toBeInTheDocument()
  })

  it('never writes a password to web storage', async () => {
    renderPage()
    fireEvent.click(screen.getByRole('tab', { name: 'Registered user' }))
    type('Email ID', 'a@b.com')
    type('Password', 'secret99')
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    await waitFor(() => expect(hoisted.leave).toHaveBeenCalled())
    expect(JSON.stringify({ ...localStorage, ...sessionStorage })).not.toContain('secret99')
  })
})

describe('guards', () => {
  it('without a held record the forms are not shown', () => {
    hoisted.handedOff.mockReturnValue(null)
    renderPage()
    expect(screen.getByText(/not being held/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Continue as guest' })).not.toBeInTheDocument()
  })

  it('without a booking cookie the booking session is reported expired', () => {
    clearCookies()
    renderPage()
    expect(screen.getByText(/booking session has expired/)).toBeInTheDocument()
  })

  it('with the flag off nothing is offered', () => {
    hoisted.env.mvcBookingHandoff = false
    renderPage()
    expect(screen.getByText('Sign-in is not available yet.')).toBeInTheDocument()
  })

  it('already signed in: shows Continue, which leaves for the server', async () => {
    document.cookie = 'UDID=abc'
    document.cookie = 'loggedin=1'
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    await waitFor(() => expect(hoisted.leave).toHaveBeenCalledWith('/book-now/login'))
  })
})
