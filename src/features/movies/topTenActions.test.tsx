import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { Ranked, type RankedMovie } from './TopTenView'

// jsdom has no modal dialogs; a plain open flag is enough to see the content.
HTMLDialogElement.prototype.showModal = function showModal() {
  this.setAttribute('open', '')
}

const base: RankedMovie = { rank: 1, title: 'Dune', genre: 'Sci-Fi', posterUrl: '', gross: '', playing: false }

const view = (movie: RankedMovie, loading = false) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <Ranked movie={movie} expanding loading={loading} />
      </MemoryRouter>
    </QueryClientProvider>,
  )

describe('Top 10 card actions', () => {
  it('shows Book Now, Watch Trailer and Info for a film at SKY', () => {
    view({ ...base, playing: true, movieId: '9' })
    expect(screen.getByRole('link', { name: 'Book Now' })).toHaveAttribute('href', expect.stringContaining('/movies/9'))
    expect(screen.getByRole('button', { name: /watch trailer/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Info' })).toBeInTheDocument()
  })

  it('gives a film SKY lists as coming soon its trailer and its details page on this site', () => {
    view({ ...base, upcoming: true, movieId: '12', trailerId: 'abcdefghijk' })
    expect(screen.queryByText('Book Now')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /watch trailer/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Info' })).toHaveAttribute('href', expect.stringContaining('/movies/12'))
  })

  it('opens a dialog on this site, not another website, for a film SKY does not list', () => {
    view({ ...base, trailerId: 'abcdefghijk', info: { plot: 'A long sand story.', year: '2026' } })
    expect(screen.queryByText('Book Now')).not.toBeInTheDocument()
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /watch trailer/i })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /^info/i }))
    expect(screen.getByText('A long sand story.')).toBeInTheDocument()
  })

  it('never shows Book Now while availability is loading', () => {
    view(base, true)
    expect(screen.queryByText('Book Now')).not.toBeInTheDocument()
    expect(screen.getByText('Checking…')).toBeDisabled()
  })

})
