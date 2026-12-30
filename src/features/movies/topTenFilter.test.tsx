import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { TopTenView, type RankedMovie, type TopTen } from './TopTenView'

const film = (rank: number, over: Partial<RankedMovie> = {}): RankedMovie => ({ rank, title: `Film ${rank}`, genre: 'Action', posterUrl: '', gross: '', playing: false, ...over })
const chart = (movies: RankedMovie[]): TopTen => ({ week: 'Week', updated: '', total: '', movies, availability: 'ready' })
const view = (data: TopTen) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <TopTenView chart={data} />
      </MemoryRouter>
    </QueryClientProvider>,
  )

describe('Top 10 filters', () => {
  it('shows the three-and-seven layout with no filter', () => {
    view(chart(Array.from({ length: 10 }, (_, i) => film(i + 1))))
    expect(screen.getByText('Top 3 Box Office Leaders')).toBeInTheDocument()
    expect(screen.getByText('Ranks #04 – #10')).toBeInTheDocument()
  })

  it('shows a lone match as one normal card under a clear heading, not a stretched leader', () => {
    view(chart([film(1), film(5, { playing: true, movieId: '7' }), film(9)]))
    fireEvent.click(screen.getByRole('button', { name: 'Now Playing at SKY' }))
    expect(screen.queryByText('Top 3 Box Office Leaders')).not.toBeInTheDocument()
    expect(screen.queryByText('Ranks #04 – #10')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /Now playing at SKY.*\(1\)/ })).toBeInTheDocument()
    expect(screen.getByText('Film 5')).toBeInTheDocument()
    expect(screen.queryByText('Film 1')).not.toBeInTheDocument()
  })

  it('explains an empty result instead of leaving blank headings, and can clear the filter', () => {
    view(chart([film(1), film(2)]))
    fireEvent.click(screen.getByRole('button', { name: 'Now Playing at SKY' }))
    expect(screen.getByText('No Top 10 movie matches these filters')).toBeInTheDocument()
    expect(screen.queryByText('Top 3 Box Office Leaders')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Show all Top 10' }))
    expect(screen.getByText('Top 3 Box Office Leaders')).toBeInTheDocument()
  })
})
