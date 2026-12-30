import type { ReactNode } from 'react'
import { cx } from './cx'
import styles from './PageBanner.module.css'
import { Eyebrow } from './Surface'

interface Props {
  image: string
  eyebrow: ReactNode
  title: string
  children?: ReactNode
  aside?: ReactNode
  hero?: boolean
}

export function PageBanner({ image, eyebrow, title, children, aside, hero = false }: Props) {
  return (
    <header className={cx(styles.banner, hero && styles.hero)}>
      <img src={image} alt="" className={styles.image} />
      <div className={styles.body}>
        <Eyebrow>{eyebrow}</Eyebrow>
        <h1>{title}</h1>
        {children && <p className={styles.text}>{children}</p>}
      </div>
      {aside && <div className={styles.aside}>{aside}</div>}
    </header>
  )
}
