import type { HTMLAttributes, ReactNode } from 'react'
import { cx } from './cx'
import styles from './Surface.module.css'

export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div {...rest} className={cx(styles.card, className)} />
}

export type Tone = 'info' | 'success' | 'warning' | 'danger'

export function Badge({ tone = 'info', children }: { tone?: Tone; children: ReactNode }) {
  return <span className={cx(styles.badge, styles[tone])}>{children}</span>
}

export function Alert({ tone = 'info', title, children }: { tone?: Tone; title?: string; children: ReactNode }) {
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={cx(styles.alert, styles[tone])}>
      {title && <strong>{title}</strong>}
      <div>{children}</div>
    </div>
  )
}

type PanelTone = 'violet' | 'warm' | 'cool'
type PanelProps = HTMLAttributes<HTMLElement> & { tone?: PanelTone; edge?: 'gold' | 'cyan' | 'violet' | 'none' }

/** The design's large gradient surface. Tone and edge vary it so neighbouring panels differ. */
export function Panel({ tone = 'violet', edge = 'gold', className, ...rest }: PanelProps) {
  return <section {...rest} className={cx(styles.panel, styles[tone], styles[`edge-${edge}`], className)} />
}

export function Eyebrow({ children }: { children: ReactNode }) {
  return <p className={styles.eyebrow}>{children}</p>
}

export function IconTile({ tone = 'warning', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={cx(styles.tile, styles[tone])} aria-hidden="true">
      {children}
    </span>
  )
}
