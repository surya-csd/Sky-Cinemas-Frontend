import { useQuery } from '@tanstack/react-query'
import { sessionQuery } from '@/api/queries'

/**
 * The one place the interface learns whether the visitor is signed in. Every sign-in call-to-action and the header read this,
 * so none of them keeps its own idea of it. It is the server's sign-in cookie, re-read on focus and on a timer, so a login in another
 * tab, from the booking flow, or an expiry shows up without a page refresh. The server still checks the cookie on every request.
 */
export function useAuth() {
  const { data, isPending } = useQuery(sessionQuery)
  return { isAuthenticated: data?.isAuthenticated === true, isPending }
}
