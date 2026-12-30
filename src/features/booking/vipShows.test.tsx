import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { vipShowsQuery, type VipShow } from '@/api/queries'
import type { Showtime } from '@/api/types'
import { brand } from '@/content/copy'
import { VipShows } from './VipShows'

const show = (sessionId: string, movieId: string, title: string): VipShow => {
  const session: Showtime = { sessionId, startsAt: '2026-12-28T21:00:00', screen: null, experience: 'VIP', seatsAvailable: null }
  return { date: '2026-12-28', movieId, title, session }
}
const view = (shows: VipShow[] | null, movieId?: string) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  if (shows) client.setQueryData(vipShowsQuery.queryKey, shows)
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <VipShows movieId={movieId} />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('Quick Booking VIP shows', () => {
  it('lists every film VIP show, each linking straight to seat selection', () => {
    view([show('a', '5', 'Dune'), show('b', '6', 'Avatar')])
    const links = screen.getAllByRole('link')
    expect(links).toHaveLength(2)
    expect(links[0]).toHaveAttribute('href', expect.stringMatching(/\/seats.*movie=5/))
  })
  it('narrows to the film picked in the form', () => {
    view([show('a', '5', 'Dune'), show('b', '6', 'Avatar')], '6')
    expect(screen.getAllByRole('link')).toHaveLength(1)
    expect(screen.getByText('Avatar')).toBeInTheDocument()
  })
  it('renders nothing when there is no VIP session', () => {
    const { container } = view([])
    expect(container).toBeEmptyDOMElement()
  })
  it('shows a skeleton, not links, while loading', () => {
    const { container } = view(null)
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
    expect(container.firstChild).toHaveAttribute('aria-hidden', 'true')
  })
})

describe('footer branding asset', () => {
  it('has one central logo reference with alt text', () => {
    expect(brand.developerLogo).toBeTruthy()
    expect(brand.developerLogoAlt).toMatch(/V2Code/)
  })
})
