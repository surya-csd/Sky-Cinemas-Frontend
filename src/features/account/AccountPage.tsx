import { QueryState } from '@/components/ui'
import { AccountSkeleton } from './AccountSkeleton'
import { ProfileView } from './ProfileView'
import { useMyAccount } from './useMyAccount'

export default function AccountPage() {
  const query = useMyAccount()
  return <QueryState query={query} loading={<AccountSkeleton rows={3} />}>{(account) => <ProfileView name={account.name} profile={account.profile} />}</QueryState>
}
