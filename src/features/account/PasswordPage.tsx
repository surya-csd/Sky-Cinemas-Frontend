import { AccountShell } from './AccountShell'
import { PasswordPanel } from './PasswordPanel'
import { useAccountName } from './useAccountName'

export default function PasswordPage() {
  return (
    <AccountShell title="Change Password" name={useAccountName()}>
      <PasswordPanel initial="change" />
    </AccountShell>
  )
}
