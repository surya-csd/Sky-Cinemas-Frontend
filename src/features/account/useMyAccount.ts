import { queryOptions, useQuery } from '@tanstack/react-query'
import { loadMyAccount } from '@/api/mvc/myAccount'

/** The signed-in member's profile, bookings and Movie Card, read from the existing site's My Account page. */
export const myAccountQuery = queryOptions({
  queryKey: ['my-account'],
  queryFn: ({ signal }) => loadMyAccount({ signal }),
  retry: false,
  staleTime: 30_000,
})

export const useMyAccount = () => useQuery(myAccountQuery)
