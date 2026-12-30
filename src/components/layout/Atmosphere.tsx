import styles from './Atmosphere.module.css'

/**
 * The night-sky backdrop shared by every screen. It is a repeating tile positioned inside the page,
 * so it scrolls with the content instead of staying fixed.
 */
export function Atmosphere() {
  return <div className={styles.sky} aria-hidden="true" />
}
