import { QueryClient } from '@tanstack/react-query'
import { setUnauthorizedHandler } from './client'
import { toApiError } from './errors'
import { sessionQuery } from './queries'

export function createQueryClient() {
  const client = new QueryClient({
    defaultOptions: {
      queries: {
        retry: (failureCount, error) => failureCount < 2 && toApiError(error).isRetryable,
        refetchOnWindowFocus: false,
      },
      // Never retry writes automatically: bookings and payments must not be repeated.
      mutations: { retry: false },
    },
  })

  setUnauthorizedHandler(() => {
    client.setQueryData(sessionQuery.queryKey, { isAuthenticated: false, displayName: null })
  })

  return client
}
