import { lazy, type ComponentType } from 'react'
import { Navigate, type RouteObject } from 'react-router'
import { AppLayout, type RouteChrome } from '@/components/layout/AppLayout'
import { paths } from '@/config/routes'
import { RequireAuth } from '@/features/auth/RequireAuth'
import { NotFoundPage, RouteErrorPage } from './errorPages'

type Load = () => Promise<{ default: ComponentType }>

function page(path: string, load: Load, handle?: RouteChrome): RouteObject {
  const Component = lazy(load)
  return { path, element: <Component />, handle }
}

/** Screens with their own reduced header. */
const focus = (path: string, load: Load) => page(path, load, { focus: true })

const devRoutes = import.meta.env.DEV
  ? [
      page(paths.styleGuide, () => import('@/features/dev/StyleGuidePage')),
      focus(`${paths.preview}/*`, () => import('@/features/dev/PreviewRoutes')),
    ]
  : []

/** Short URLs asked for on the /test site. They forward to the paths the live website already uses. */
const alias = (path: string, to: string): RouteObject => ({ path, element: <Navigate to={to} replace /> })

export const routes: RouteObject[] = [
  {
    element: <AppLayout />,
    // Anything that fails outside a single screen (the header, footer or layout itself) still gets a friendly page.
    errorElement: <RouteErrorPage />,
    children: [
      {
        errorElement: <RouteErrorPage />,
        children: [
          page(paths.home, () => import('@/features/home/HomePage'), { home: true }),
          page(paths.movies, () => import('@/features/movies/MoviesPage')),
          page(paths.nowShowing, () => import('@/features/movies/MoviesPage')),
          page(paths.comingSoon, () => import('@/features/movies/MoviesPage')),
          focus(paths.movie, () => import('@/features/movies/MovieDetailsPage')),
          focus(paths.selectShowtime, () => import('@/features/showtimes/SelectShowtimePage')),
          page(paths.showtimes, () => import('@/features/showtimes/ShowtimesPage')),
          focus(paths.seats, () => import('@/features/booking/SeatSelectionPage')),
          page(paths.concessions, () => import('@/features/concessions/ConcessionsPage')),
          focus(paths.summary, () => import('@/features/booking/SummaryPage')),
          focus(paths.bookingAccount, () => import('@/features/booking/AccountPage')),
          focus(paths.payment, () => import('@/features/booking/PaymentPage')),
          focus(paths.paymentFailed, () => import('@/features/booking/PaymentFailedPage')),
          focus(paths.confirmation, () => import('@/features/booking/ConfirmationPage')),
          focus(paths.confirmed, () => import('@/features/booking/ConfirmationPage')),
          page(paths.topTen, () => import('@/features/movies/TopTenPage')),
          page(paths.vip, () => import('@/features/vip/VipPage')),
          page(paths.movieCard, () => import('@/features/movie-card/MovieCardPage')),
          page(paths.services, () => import('@/features/content/ServicesPage')),
          page(paths.contact, () => import('@/features/content/ContactPage')),
          page(paths.terms, () => import('@/features/content/TermsPage')),
          page(paths.privacy, () => import('@/features/content/PrivacyPage')),
          focus(paths.login, () => import('@/features/account/LoginPage')),
          focus(paths.register, () => import('@/features/account/RegisterPage')),
          focus(paths.forgotPassword, () => import('@/features/account/ForgotPasswordPage')),
          {
            element: <RequireAuth />,
            children: [
              focus(paths.account, () => import('@/features/account/AccountPage')),
              focus(paths.bookings, () => import('@/features/account/BookingsPage')),
              focus(paths.myCard, () => import('@/features/account/MyCardPage')),
              focus(paths.movieCardRecharge, () => import('@/features/movie-card/RechargePage')),
              focus(paths.password, () => import('@/features/account/PasswordPage')),
              page(paths.transactions, () => import('@/features/account/TransactionsPage')),
            ],
          },
          alias('/terms-conditions', paths.terms),
          alias('/terms', paths.terms),
          alias('/privacy', paths.privacy),
          alias('/privacy-policy.html', paths.privacy),
          alias('/showtimes', paths.showtimes),
          alias('/movie-card', paths.movieCard),
          alias('/contact', paths.contact),
          alias('/vip', paths.vip),
          ...devRoutes,
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
]
