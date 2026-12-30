import { QueryState } from '@/components/ui'
import { AccountSkeleton } from './AccountSkeleton'
import { BookingsView } from './BookingsView'
import { useMyAccount } from './useMyAccount'

export default function BookingsPage() {
  const query = useMyAccount()
  return <QueryState query={query} loading={<AccountSkeleton rows={4} />}>{(account) => <BookingsView name={account.name} bookings={account.bookings} />}</QueryState>
}
