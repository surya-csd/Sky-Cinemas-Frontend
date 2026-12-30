import type { MovieSummary } from '@/api/types'
import { cx } from '@/components/ui/cx'
import { SkeletonCard } from '@/components/ui'
import { MovieCard } from './MovieCard'
import styles from './MovieCollection.module.css'

/** `featureAt` gives one position the wide card, as on the home design. */
export function MovieGrid({ movies, upcoming, featureAt, vip }: { movies: MovieSummary[]; upcoming?: boolean; featureAt?: number; vip?: boolean }) {
  return (
    <ul className={styles.grid}>
      {movies.map((movie, index) => (
        <li key={movie.id} className={cx(index === featureAt && styles.wide)}>
          <MovieCard movie={movie} upcoming={upcoming} featured={index === featureAt} vip={vip} />
        </li>
      ))}
    </ul>
  )
}

/** Poster-shaped placeholders in the same grid, shown while the movie list loads. */
export function MovieGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <ul className={styles.grid} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <li key={i}>
          <SkeletonCard />
        </li>
      ))}
    </ul>
  )
}
