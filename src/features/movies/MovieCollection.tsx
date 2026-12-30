import { useQuery, type UseQueryOptions } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import type { MovieList } from '@/api/types'
import { EmptyState, QueryState } from '@/components/ui'
import { MovieGrid, MovieGridSkeleton } from './MovieGrid'
import { SnapshotNotice } from './SnapshotNotice'

interface Props {
  query: UseQueryOptions<MovieList, Error, MovieList, string[]>
  emptyTitle: string
  upcoming?: boolean
  featureAt?: number
  /** Premium presentation for the VIP lounge listing. */
  vip?: boolean
  /** Shown instead of the error message when the list cannot be loaded at all. */
  unavailable?: ReactNode
}

/** A grid of movies with the shared loading, error and empty states. */
export function MovieCollection({ query, emptyTitle, upcoming, featureAt, unavailable, vip }: Props) {
  const result = useQuery(query)
  if (unavailable && result.isError) return unavailable

  return (
    <QueryState
      query={result}
      loading={<MovieGridSkeleton />}
      isEmpty={(data) => data.movies.length === 0}
      empty={<EmptyState title={emptyTitle} />}
    >
      {(data) => (
        <>
          <SnapshotNotice asOf={data.snapshotAsOf} />
          <MovieGrid movies={data.movies} upcoming={upcoming} featureAt={featureAt} vip={vip} />
        </>
      )}
    </QueryState>
  )
}
