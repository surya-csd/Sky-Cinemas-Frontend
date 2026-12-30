// Every path in the app. Paths that exist on the current website are kept unchanged.
export const paths = {
  home: '/',
  movies: '/movies',
  nowShowing: '/now-showing',
  comingSoon: '/coming-soon',
  movie: '/movies/:movieId',
  selectShowtime: '/movies/:movieId/book',
  showtimes: '/movie-showtimes',
  seats: '/booking/:sessionId/seats',
  concessions: '/booking/:sessionId/food',
  summary: '/booking/:sessionId/summary',
  bookingAccount: '/booking/:sessionId/account',
  payment: '/booking/:sessionId/payment',
  confirmation: '/booking/:sessionId/confirmation',
  /** Where the server returns a paid booking (`?id=` is the server's encrypted booking id). */
  confirmed: '/booking/confirmed',
  paymentFailed: '/booking/payment-failed',
  login: '/login',
  register: '/register',
  forgotPassword: '/forgot-password',
  account: '/my-account',
  bookings: '/my-account/bookings',
  myCard: '/my-account/movie-card',
  password: '/my-account/password',
  transactions: '/my-account/transactions',
  vip: '/vip-cinema',
  movieCard: '/moviecard',
  movieCardRecharge: '/moviecard/recharge',
  topTen: '/toptenmovies',
  services: '/services',
  contact: '/contact-us',
  terms: '/terms-and-conditions',
  privacy: '/privacy-policy',
  styleGuide: '/dev/ui',
  preview: '/preview',
} as const

const fill = (path: string, params: Record<string, string>) =>
  path.replace(/:(\w+)/g, (_, key: string) => encodeURIComponent(params[key] ?? ''))

export interface SessionRef {
  sessionId: string
  movieId: string
  /** Business date of the session, needed to look it up again. */
  date: string
}

export const toMovie = (movieId: string) => fill(paths.movie, { movieId })

export const toSelectShowtime = (movieId: string, date?: string, sessionId?: string, extra: Record<string, string> = {}) => {
  const query = new URLSearchParams(extra)
  if (date) query.set('date', date)
  if (sessionId) query.set('session', sessionId)
  return `${fill(paths.selectShowtime, { movieId })}${query.size ? `?${query}` : ''}`
}

type BookingStep = 'seats' | 'summary' | 'payment' | 'confirmation' | 'bookingAccount'

export const toBooking = (step: BookingStep, ref: SessionRef, extra: Record<string, string> = {}) =>
  `${fill(paths[step], { sessionId: ref.sessionId })}?${new URLSearchParams({ movie: ref.movieId, date: ref.date, ...extra })}`

/** The movie page's booking section (date, showtime, category, then the seat map). Optionally with a showtime already chosen. */
export const toBookTickets = (movieId: string, choice: { date?: string; sessionId?: string } = {}) => {
  const query = new URLSearchParams()
  if (choice.date) query.set('date', choice.date)
  if (choice.sessionId) query.set('session', choice.sessionId)
  return `${toMovie(movieId)}${query.size ? `?${query}` : ''}#book`
}
