import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it } from 'vitest'
import { MovieCardSection } from '@/features/home/Sections'
import MovieCardPage from '@/features/movie-card/MovieCardPage'

const clear = () => {
  document.cookie = 'loggedin=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/'
  document.cookie = 'UDID=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/'
}
const page = (node: React.ReactNode) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>{node}</MemoryRouter>
    </QueryClientProvider>,
  )
afterEach(clear)

describe('sign-in calls to action follow the signed-in state', () => {
  it('offers Login / Signup when signed out', async () => {
    page(<MovieCardSection />)
    expect(await screen.findByRole('link', { name: /login \/ signup to register/i })).toBeInTheDocument()
  })

  it('stops offering Login / Signup once the sign-in cookies are present', async () => {
    document.cookie = 'loggedin=1; path=/'
    document.cookie = 'UDID=abc; path=/'
    page(
      <>
        <MovieCardSection />
        <MovieCardPage />
      </>,
    )
    await waitFor(() => expect(screen.queryByRole('link', { name: /login \/ signup/i })).not.toBeInTheDocument())
    expect(screen.queryByRole('link', { name: /sign in to manage/i })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: /my account/i })).toBeInTheDocument()
  })
})
