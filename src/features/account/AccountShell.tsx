import { CreditCard, KeyRound, LogOut, Ticket, User } from 'lucide-react'
import type { ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { NavLink, useNavigate } from 'react-router'
import { siteLogout } from '@/api/mvc/account'
import { ProfileAvatar } from '@/components/layout/ProfileAvatar'
import { FocusHeader } from '@/components/layout/FocusHeader'
import { Page } from '@/components/layout/Page'
import { Button, Panel, useToast } from '@/components/ui'
import { cx } from '@/components/ui/cx'
import { accountNav } from '@/config/navigation'
import { paths } from '@/config/routes'
import styles from './Account.module.css'
import { initials } from './initials'

const icons = [Ticket, CreditCard, User, KeyRound]

export function AccountShell({ title, name, children }: { title: string; name: string; children: ReactNode }) {
  const notify = useToast()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const signOut = async () => {
    const done = await siteLogout()
    await queryClient.invalidateQueries({ queryKey: ['session'] })
    if (done) void navigate(paths.home)
    else notify('We could not sign you out. Please try again.', 'warning')
  }
  return (
    <>
      <FocusHeader
        back={{ to: paths.home, label: 'Home' }}
        right={
          <ProfileAvatar />
        }
      />
      <Page title={title} bare>
        <div className={styles.layout}>
          <Panel edge="violet" className={styles.side}>
            <div className={styles.who}>
              <span className={styles.avatar}>{initials(name)}</span>
              <div>
                <strong>{name}</strong>
                <p className={styles.muted}>SKY Member</p>
              </div>
            </div>
            <nav aria-label="Account">
              {accountNav.map((item, index) => {
                const Icon = icons[index] ?? User
                return (
                  <NavLink key={item.to} to={item.to} end className={({ isActive }) => cx(styles.link, isActive && styles.current)}>
                    <Icon size={15} aria-hidden="true" /> {item.label}
                  </NavLink>
                )
              })}
              <Button variant="ghost" onClick={() => void signOut()}>
                <LogOut size={15} aria-hidden="true" /> Sign Out
              </Button>
            </nav>
          </Panel>
          <div className={styles.content}>{children}</div>
        </div>
      </Page>
    </>
  )
}
