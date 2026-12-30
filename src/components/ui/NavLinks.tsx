import { ArrowLeft, ArrowRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, type LinkProps } from 'react-router'
import { cx } from './cx'
import styles from './NavLinks.module.css'

/** Premium "go back" control used in every focused header. */
export function BackLink({ children, className, ...rest }: Omit<LinkProps, 'children'> & { children: ReactNode }) {
  return (
    <Link {...rest} className={cx(styles.back, className)}>
      <span className={styles.badge} aria-hidden="true">
        <ArrowLeft size={14} />
      </span>
      {children}
    </Link>
  )
}

/** "See all" and "View all" links: a pill with a gold arrow that slides on hover. */
export function ArrowLink({ children, className, ...rest }: Omit<LinkProps, 'children'> & { children: ReactNode }) {
  return (
    <Link {...rest} className={cx(styles.arrow, className)}>
      {children}
      <span className={styles.badge} aria-hidden="true">
        <ArrowRight size={14} />
      </span>
    </Link>
  )
}
