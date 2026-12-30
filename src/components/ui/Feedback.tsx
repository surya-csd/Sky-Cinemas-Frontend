import type { UseQueryResult } from '@tanstack/react-query'
import { Inbox, TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { toApiError } from '@/api/errors'
import { BrandLoader } from './BrandLoader'
import { Button } from './Button'
import { useDelayed } from './useDelayed'
import styles from './Feedback.module.css'

export function Spinner({ label = 'Loading', hint, size = 'block' }: { label?: string; hint?: string; size?: 'page' | 'block' | 'inline' }) {
  return <BrandLoader label={label} hint={hint} size={size} />
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className={styles.center}>
      <span className={styles.icon}>
        <Inbox size={24} aria-hidden="true" />
      </span>
      <h3>{title}</h3>
      {children}
    </div>
  )
}

export function ErrorState({ title = 'Something went wrong', message, onRetry }: { title?: string; message?: string; onRetry?: () => void }) {
  return (
    <div role="alert" className={styles.center}>
      <span className={styles.icon}>
        <TriangleAlert size={24} aria-hidden="true" />
      </span>
      <h3>{title}</h3>
      {message && <p className={styles.muted}>{message}</p>}
      {onRetry && (
        <Button variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  )
}

interface QueryStateProps<T> {
  query: UseQueryResult<T>
  children: (data: T) => ReactNode
  loading?: ReactNode
  isEmpty?: (data: T) => boolean
  empty?: ReactNode
}

/** Gives every server-backed view the same loading, error and empty behaviour. */
export function QueryState<T>({ query, children, loading, isEmpty, empty }: QueryStateProps<T>) {
  const showLoader = useDelayed(query.isPending)
  if (query.isPending) {
    // Nothing is drawn for the first moment, so a fast answer never flashes a loader.
    return (
      <div role="status" aria-busy="true" aria-label="Loading" style={showLoader ? undefined : { minHeight: '12rem' }}>
        {showLoader && (loading ?? <BrandLoader />)}
      </div>
    )
  }
  if (query.isError) {
    return <ErrorState message={toApiError(query.error).message} onRetry={() => void query.refetch()} />
  }
  if (isEmpty?.(query.data)) return empty ?? <EmptyState title="Nothing to show yet" />
  return children(query.data)
}
