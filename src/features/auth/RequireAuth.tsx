import { useQuery } from '@tanstack/react-query'
import { Navigate, Outlet, useLocation } from 'react-router'
import { toApiError } from '@/api/errors'
import { sessionQuery } from '@/api/queries'
import { ErrorState, Spinner } from '@/components/ui'
import { paths } from '@/config/routes'

/**
 * Route guard for signed-in pages. This is a navigation convenience only:
 * the API must enforce authentication and ownership on every protected request.
 */
export function RequireAuth() {
  const location = useLocation()
  const session = useQuery(sessionQuery)

  if (session.isPending) return <Spinner label="Checking your session" />
  if (session.isError) {
    return <ErrorState message={toApiError(session.error).message} onRetry={() => void session.refetch()} />
  }
  if (!session.data.isAuthenticated) {
    return <Navigate to={paths.login} replace state={{ from: `${location.pathname}${location.search}` }} />
  }
  return <Outlet />
}
