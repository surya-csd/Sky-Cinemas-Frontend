import type { ReactNode } from 'react'
import { Container } from './Container'
import styles from './Page.module.css'

interface PageProps {
  title: string
  description?: string
  size?: 'narrow' | 'default' | 'wide'
  /** The screen supplies its own visible heading (banner or panel). */
  bare?: boolean
  /** Full-width content above the container. */
  lead?: ReactNode
  children?: ReactNode
}

/** Standard page frame: document title, main landmark, heading and container. */
export function Page({ title, description, size, bare, lead, children }: PageProps) {
  return (
    <main>
      {lead}
      <Container size={size} className={styles.page}>
        <title>{`${title} | SKY Cinemas`}</title>
        {!bare && (
          <header>
            <h1>{title}</h1>
            {description && <p className={styles.description}>{description}</p>}
          </header>
        )}
        {children}
      </Container>
    </main>
  )
}
