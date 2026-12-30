import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { MovieSummary, Showtime } from '@/api/types'
import { prices, standardLayout } from '@/features/booking/seatLayout/__fixtures__/layouts'
import { categoryAvailability } from '@/features/booking/seatLayout/selection'
import { parseSeatLayout } from '@/features/booking/seatLayout/parse'
import { InlineCategory } from './InlineCategory'
import { MovieRow } from './ShowtimesView'

const layout = parseSeatLayout(standardLayout, prices)
const counts = categoryAvailability(layout)
const state = vi.hoisted(() => ({ planFails: false, calls: { categories: 0, plan: 0 } }))

vi.mock('@/config/env', async (original) => ({ env: { ...((await original()) as { env: object }).env, seatPlanApi: true, cinemaId: '0000000001' } }))
vi.mock('@/api/queries', async (original) => {
  const real = (await original()) as typeof import('@/api/queries')
  return {
    ...real,
    categoriesQuery: (sessionId: string) => ({
      queryKey: ['t-categories', sessionId],
      queryFn: async () => {
        state.calls.categories++
        return [{ id: '0000000002', name: 'General' }, { id: '0000000001', name: 'Family' }]
      },
    }),
  }
})
vi.mock('@/features/booking/seatPlanCounts', () => ({
  seatPlanCountsQuery: (sessionId: string) => ({
    queryKey: ['t-plan', sessionId],
    queryFn: async () => {
      state.calls.plan++
      if (state.planFails) throw new Error('down')
      return layout
    },
    retry: false,
  }),
}))

const at = (sessionId: string, experience: string | null, startsAt = '2026-12-28T20:30:00'): Showtime => ({ sessionId, startsAt, screen: null, experience, seatsAvailable: null })
const movie = { id: '9', title: 'Film', language: 'English', genre: 'Drama', rating: 'PG', runTimeMinutes: 100, openingDate: null, posterUrl: '', trailerId: null } satisfies MovieSummary

function Where() {
  const location = useLocation()
  return <p data-testid="where">{location.pathname + location.search}</p>
}
const wrap = (node: React.ReactNode) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        {node}
        <Where />
      </MemoryRouter>
    </QueryClientProvider>,
  )

beforeEach(() => {
  state.planFails = false
  state.calls = { categories: 0, plan: 0 }
})

describe('inline category on a movie card', () => {
  it('shows the live free seats of each category, never a placeholder number', async () => {
    wrap(<InlineCategory movieId="9" date="2026-12-28" session={at('s1', 'STANDARD')} />)
    expect(await screen.findByText(`${counts.general} seats available`)).toBeInTheDocument()
    expect(screen.getByText(`${counts.family} seats available`)).toBeInTheDocument()
    expect(screen.queryByText(/^0 seats/)).not.toBeInTheDocument()
  })

  it('needs a category before going on, then opens the seat page with it', async () => {
    wrap(<InlineCategory movieId="9" date="2026-12-28" session={at('s1', 'STANDARD')} />)
    const go = await screen.findByRole('button', { name: /go to seat selection/i })
    expect(go).toBeDisabled()
    fireEvent.click(await screen.findByRole('radio', { name: /family/i }))
    fireEvent.click(go)
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/seats'))
    const where = screen.getByTestId('where').textContent ?? ''
    expect(where).toContain('movie=9')
    expect(where).toContain('date=2026-12-28')
    expect(where).toContain('cat=family')
    expect(state.calls.plan).toBeGreaterThanOrEqual(2) // shown once, read again before going on
  })

  it('does not offer a category whose availability could not be read', async () => {
    state.planFails = true
    wrap(<InlineCategory movieId="9" date="2026-12-28" session={at('s1', 'STANDARD')} />)
    expect(await screen.findByRole('alert')).toHaveTextContent(/could not load the available seats/i)
    for (const radio of screen.getAllByRole('radio')) expect(radio).toBeDisabled()
    expect(screen.getByRole('button', { name: /go to seat selection/i })).toBeDisabled()
  })
})

describe('movie card showtime choice', () => {
  const sessions = [at('std', 'STANDARD'), at('vip', 'VIP', '2026-12-28T22:00:00')]
  const row = () => wrap(<MovieRow movie={movie} sessions={sessions} date="2026-12-28" />)

  it('opens the category panel for a Standard showtime and navigates nowhere yet', async () => {
    row()
    fireEvent.click(screen.getByRole('button', { name: /8:30 pm/i }))
    expect(await screen.findByText('Select Category')).toBeInTheDocument()
    expect(screen.getByTestId('where')).toHaveTextContent('/')
    expect(screen.getByTestId('where').textContent).not.toContain('/seats')
  })

  it('shows a go button for VIP, with no category, and navigates only when it is pressed', async () => {
    row()
    fireEvent.click(screen.getByRole('button', { name: /8:30 pm/i }))
    await screen.findByText('Select Category')
    fireEvent.click(screen.getByRole('button', { name: /10:00 pm/i }))
    const go = await screen.findByRole('button', { name: /go to seat selection/i })
    expect(screen.queryByText('Select Category')).not.toBeInTheDocument()
    expect(screen.queryByRole('radio')).not.toBeInTheDocument()
    expect(screen.getByTestId('where').textContent).not.toContain('/seats')
    fireEvent.click(go)
    await waitFor(() => expect(screen.getByTestId('where').textContent).toContain('/seats'))
    expect(screen.getByTestId('where').textContent).not.toContain('cat=')
    expect(state.calls.categories).toBe(1) // only the Standard one was ever asked
  })
})
