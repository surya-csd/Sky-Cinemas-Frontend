import { fireEvent as userEvent, render, screen, waitFor } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { wsClient } from '@/api/client'
import { createQueryClient } from '@/api/queryClient'
import { sessionQuery } from '@/api/queries'
import type { Session } from '@/api/types'
import { paths } from '@/config/routes'
import { AppProviders } from './AppProviders'
import { routes } from './router'

// Test-only fixtures shaped like the live ASMX answers (see docs/LIVE_API_REQUEST_RESPONSE_REFERENCE.md).
const xml = (body: string) => `<?xml version="1.0" encoding="utf-8"?>${body}`
const ok = '<status><StatusID>1</StatusID><StatusDescription>OK</StatusDescription></status>'

const answers: Record<string, string> = {
  GetMoviesShowDates: xml(
    `<DateList xmlns="http://www.skycinemaskw.com/">${ok}<SessionDateList><SessiondateApp><PassingDate>20300110000000</PassingDate></SessiondateApp></SessionDateList></DateList>`,
  ),
  GetMovieShowtimeByDate: xml(
    `<MovieitemList xmlns="http://www.skycinemaskw.com/">${ok}<Movieitems><Movieitem>
      <Movie_strRating>PG</Movie_strRating><FilmCat_strName>Drama</FilmCat_strName><Film_strCode>1</Film_strCode>
      <Film_strTitle>Test Film</Film_strTitle><Film_intDuration>95</Film_intDuration>
      <Film_strURLforGraphic>http://media.test/1.jpg</Film_strURLforGraphic>
      <movieshowtimes><MovieShowTime><Session_strID>s1</Session_strID>
        <Session_dtmDate_Time>1/10/2030 6:30:00 PM</Session_dtmDate_Time><Session_decSeats_Available>20</Session_decSeats_Available>
      </MovieShowTime></movieshowtimes></Movieitem></Movieitems></MovieitemList>`,
  ),
  GetMovieList_ByType: xml(
    `<MovieInfoList xmlns="http://www.skycinemaskw.com/"><MovieInfoItem><MovieInfo>
      <Movie_strRating>TBC</Movie_strRating><FilmCat_strName>Comedy</FilmCat_strName><Film_strCode>2</Film_strCode>
      <Film_strTitle>Upcoming Film</Film_strTitle><Film_intDuration>100</Film_intDuration>
      <Film_strURLforGraphicweb>http://media.test/2.jpg</Film_strURLforGraphicweb>
      <Film_dtmOpeningDate>1/24/2031 12:00:00 AM</Film_dtmOpeningDate>
      <Film_strDescriptionLong>A story.</Film_strDescriptionLong><Actors>A One, B Two.</Actors><Director>C Three.</Director>
    </MovieInfo></MovieInfoItem>${ok}</MovieInfoList>`,
  ),
  GetCategory: xml(
    `<ListCategory xmlns="http://www.skycinemaskw.com/">${ok}<CategoryList><Category><CategoryID>0000000002</CategoryID><CategoryName>General</CategoryName></Category></CategoryList></ListCategory>`,
  ),
}

function renderAt(path: string, session: Session) {
  vi.spyOn(wsClient, 'post').mockImplementation(async (url: string) => ({ data: answers[url.replace('/', '')] }))
  const client = createQueryClient()
  client.setQueryData(sessionQuery.queryKey, session)
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(
    <AppProviders client={client}>
      <RouterProvider router={router} />
    </AppProviders>,
  )
  return router
}

const signedOut: Session = { isAuthenticated: false, displayName: null }

describe('routing', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('renders the shared header, footer and home page', async () => {
    renderAt(paths.home, signedOut)
    expect(await screen.findByRole('heading', { name: 'Find Your Perfect Show' })).toBeInTheDocument()
    expect((await screen.findAllByRole('heading', { name: 'Test Film' })).length).toBeGreaterThan(0)
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument()
    expect(screen.getByRole('contentinfo')).toBeInTheDocument()
  })

  it('books a showtime through the quick booking selects', async () => {
    const router = renderAt(paths.home, signedOut)
    const book = await screen.findByRole('button', { name: 'Book Now' })
    expect(book).toBeDisabled()
    await screen.findByRole('option', { name: 'Test Film' })
    userEvent.change(screen.getByLabelText('Select a Movie'), { target: { value: '1' } })
    await screen.findByRole('option', { name: /10 Jan/ })
    userEvent.change(screen.getByLabelText('Select Date'), { target: { value: '2030-01-10' } })
    await screen.findByRole('option', { name: /6:30/ })
    userEvent.change(screen.getByLabelText('Select Time'), { target: { value: 's1' } })
    // The service offers one category, so it is chosen; the button enables once that is known.
    await waitFor(() => expect(book).toBeEnabled())
    userEvent.click(book)
    expect(await screen.findByRole('heading', { name: 'Select Your Seats' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/booking/s1/seats')
  })

  it('shows a movie with its showtimes and goes straight to the seat map', async () => {
    renderAt('/movies/1', signedOut)
    expect(await screen.findByRole('heading', { name: 'Test Film' })).toBeInTheDocument()
    // Choosing a time does not navigate; the button does, once the choice is complete.
    const time = await screen.findByRole('button', { name: /6:30/ })
    expect(screen.queryByRole('link', { name: /Go to Seat Selection/i })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Go to Seat Selection/i })).toBeDisabled()
    userEvent.click(time)
    // The service offers one category (General), so it is chosen for the visitor.
    const go = await screen.findByRole('link', { name: /Go to Seat Selection/i })
    expect(go).toHaveAttribute('href', '/booking/s1/seats?movie=1&date=2030-01-10&cat=general')
  })

  it('asks for a ticket category when the service offers more than one', async () => {
    const saved = answers.GetCategory ?? ''
    answers.GetCategory = xml(
      `<ListCategory xmlns="http://www.skycinemaskw.com/">${ok}<CategoryList><Category><CategoryID>0000000002</CategoryID><CategoryName>General</CategoryName></Category><Category><CategoryID>0000000001</CategoryID><CategoryName>Family</CategoryName></Category></CategoryList></ListCategory>`,
    )
    try {
      renderAt('/movies/1', signedOut)
      userEvent.click(await screen.findByRole('button', { name: /6:30/ }))
      const family = await screen.findByRole('radio', { name: /Family/ })
      // No category is pre-selected, so there is nowhere to go yet and the reason is shown.
      expect(screen.getByRole('radio', { name: /General/ })).toHaveAttribute('aria-checked', 'false')
      expect(screen.getByText('Choose a ticket category to continue.')).toBeInTheDocument()
      expect(screen.queryByRole('link', { name: /Go to Seat Selection/i })).not.toBeInTheDocument()
      userEvent.click(family)
      expect(await screen.findByRole('link', { name: /Go to Seat Selection/i })).toHaveAttribute('href', expect.stringContaining('cat=family'))
    } finally {
      answers.GetCategory = saved
    }
  })

  it.each([
    [paths.movies, 'Movies'],
    [paths.comingSoon, 'Coming Soon'],
    [paths.showtimes, 'Movie Showtimes'],
    ['/movies/1/book', 'Select Showtime'],
    [paths.vip, 'Luxury, From Start to Finish'],
    [paths.movieCard, 'Movie Card'],
    [paths.services, 'Make Every Occasion Special'],
    [paths.contact, 'Contact Us'],
    [paths.topTen, 'Top 10 U.S. Movies'],
    [paths.register, 'Create Account'],
    [paths.forgotPassword, 'Forgot Password'],
    [paths.confirmation.replace(':sessionId', 's1'), 'No confirmed booking'],
  ])('serves the screen at %s', async (path, heading) => {
    renderAt(path, signedOut)
    expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument()
  })

  it('never offers payment or a seat map without server data', async () => {
    renderAt('/booking/s1/payment?movie=1&date=2030-01-10', signedOut)
    expect(await screen.findByRole('button', { name: 'Complete Booking' })).toBeDisabled()
  })

  it('shows the not-found page for unknown paths', async () => {
    renderAt('/nope', signedOut)
    expect(await screen.findByRole('heading', { name: 'Scene not found' })).toBeInTheDocument()
  })

  it.each(['/privacy', '/terms', '/Privacy-Policy/'])('opens the legal page for the short or mistyped address %s', async (path) => {
    renderAt(path, signedOut)
    expect(await screen.findByRole('heading', { level: 1, name: /Privacy Policy|Terms & Conditions/ })).toBeInTheDocument()
  })

  it.each([paths.account, paths.bookings, paths.myCard, paths.password, paths.transactions])('sends signed-out visitors of %s to login', async (path) => {
    const router = renderAt(path, signedOut)
    expect(await screen.findByRole('heading', { name: 'Welcome Back' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe(paths.login)
  })

  it('lets a signed-in customer in', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 200, redirected: false, url: '/my-account', text: async () => '<section class="myact-hr-shadow"><h2>Test</h2></section>' }) as unknown as Response))
    renderAt(paths.account, { isAuthenticated: true, displayName: 'Test' })
    expect(await screen.findByRole('heading', { name: 'Personal Information' })).toBeInTheDocument()
  })
})
