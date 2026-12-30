import { NavLink } from 'react-router'
import { paths } from '@/config/routes'
import styles from './Legal.module.css'

/** Switches between the two legal pages. */
export function LegalNav() {
  return (
    <nav className={styles.tabs} aria-label="Legal pages">
      <NavLink to={paths.terms} className={({ isActive }) => (isActive ? `${styles.tab} ${styles.current}` : styles.tab)}>
        Terms &amp; Conditions
      </NavLink>
      <NavLink to={paths.privacy} className={({ isActive }) => (isActive ? `${styles.tab} ${styles.current}` : styles.tab)}>
        Privacy Policy
      </NavLink>
    </nav>
  )
}
