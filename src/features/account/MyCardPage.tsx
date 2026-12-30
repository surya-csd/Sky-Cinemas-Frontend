import { QueryState } from '@/components/ui'
import { AccountSkeleton } from './AccountSkeleton'
import { MyCardView } from './MyCardView'
import { useMyAccount } from './useMyAccount'

export default function MyCardPage() {
  const query = useMyAccount()
  return <QueryState query={query} loading={<AccountSkeleton rows={2} />}>{(account) => <MyCardView name={account.name} card={account.card} />}</QueryState>
}
