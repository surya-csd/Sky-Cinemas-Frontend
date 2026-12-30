import { QueryClientContext, useQuery } from '@tanstack/react-query'
import { useContext } from 'react'
import { User } from 'lucide-react'
import { Link } from 'react-router'
import { paths } from '@/config/routes'
import { initials } from '@/features/account/initials'
import { myAccountQuery } from '@/features/account/useMyAccount'
import { useAuth } from '@/features/auth/useAuth'
import styles from './ProfileAvatar.module.css'

interface Props {
  /** What a visitor who is not signed in sees: a round sign-in link, or nothing (inside a booking, where leaving would lose the seats). */
  signedOut?: 'login' | 'hide'
}

/**
 * The signed-in member as a round avatar: first letter of the first name and of the last name ("SP"). It links to My Account.
 * The profile is read only once the visitor is signed in, and shows a plain person icon until the name has arrived.
 */
export function ProfileAvatar(props: Props) {
  // Without the app's query client (an isolated render) there is no sign-in state to read, so nothing is drawn.
  return useContext(QueryClientContext) ? <SignedInAvatar {...props} /> : null
}

function SignedInAvatar({ signedOut = 'login' }: Props) {
  const { isAuthenticated } = useAuth()
  const account = useQuery({ ...myAccountQuery, enabled: isAuthenticated })
  const name = account.data?.name?.trim() ?? ''

  if (!isAuthenticated) {
    if (signedOut === 'hide') return null
    return (
      <Link to={paths.login} className={styles.avatar} aria-label="Login / Signup">
        <User size={18} aria-hidden="true" />
      </Link>
    )
  }
  return (
    <Link to={paths.account} className={styles.avatar} aria-label={name ? `My Account: ${name}` : 'My Account'} title={name || 'My Account'}>
      {name ? initials(name) : <User size={18} aria-hidden="true" />}
    </Link>
  )
}
