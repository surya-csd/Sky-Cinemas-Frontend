import logo from '@/assets/sky-logo.png'
import { cx } from './cx'
import styles from './BrandLoader.module.css'

interface Props {
  /** What is loading, shown under the logo and read out by screen readers. */
  label?: string
  /** A second, calmer line: what the visitor is waiting for. */
  hint?: string
  /** `page` fills the viewport area, `block` sits inside a card or section, `inline` is a small ring beside text. */
  size?: 'page' | 'block' | 'inline'
}

/**
 * The site's loading state: the SKY logo inside a slowly turning gold-to-cyan ring, a soft glow and a sweeping light bar, on the site's
 * own gradient. It replaces blank space while a request is running. With reduced motion the ring and bar stand still and the logo
 * stays visible, so the message is the same.
 */
export function BrandLoader({ label = 'Loading', hint, size = 'block' }: Props) {
  if (size === 'inline') {
    return (
      <span role="status" className={styles.inline}>
        <span className={styles.ring} aria-hidden="true" />
        <span>{label}</span>
      </span>
    )
  }
  return (
    <div role="status" aria-live="polite" className={cx(styles.wrap, size === 'page' && styles.page)}>
      <div className={styles.orb} aria-hidden="true">
        <span className={styles.glow} />
        <span className={styles.ring} />
        <img src={logo} alt="" className={styles.logo} />
      </div>
      <p className={styles.label}>
        {label}
        <span className={styles.dots} aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
      </p>
      {hint && <p className={styles.hint}>{hint}</p>}
      <span className={styles.bar} aria-hidden="true" />
    </div>
  )
}
