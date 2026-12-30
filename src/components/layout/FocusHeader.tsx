import type { ReactNode } from 'react'
import { BackLink } from '@/components/ui'
import { Container } from './Container'
import styles from './FocusHeader.module.css'
import { Brand } from './Header'

interface Props {
  back?: { to: string; label: string }
  center?: ReactNode
  right?: ReactNode
  /** Message to confirm before the logo takes the visitor home. */
  confirmLeave?: string
}

/** The reduced header used by booking, sign-in and account screens. It stays at the top while scrolling. */
export function FocusHeader({ back, center, right, confirmLeave }: Props) {
  return (
    <header className={styles.header}>
      <Container size="wide" className={styles.bar}>
        <div className={styles.start}>
          {back && <BackLink to={back.to}>{back.label}</BackLink>}
          <Brand confirmLeave={confirmLeave} />
        </div>
        {center && <div className={styles.center}>{center}</div>}
        {right && <div className={styles.end}>{right}</div>}
      </Container>
    </header>
  )
}
