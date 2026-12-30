import { Skeleton, SkeletonRow, SkeletonText } from '@/components/ui'

/** Placeholder with the shape of the account pages: a heading, a panel of fields or rows. */
export function AccountSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div role="status" aria-busy="true" aria-label="Loading your account">
      <Skeleton height="2rem" width="12rem" radius="var(--radius-pill)" />
      <div aria-hidden="true" style={{ display: 'grid', gap: 'var(--space-4)', marginTop: 'var(--space-4)' }}>
        <SkeletonText lines={2} />
        {Array.from({ length: rows }, (_, i) => (
          <SkeletonRow key={i} />
        ))}
      </div>
    </div>
  )
}

