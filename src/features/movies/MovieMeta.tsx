import type { MovieSummary } from '@/api/types'
import { Badge } from '@/components/ui'
import { cx } from '@/components/ui/cx'
import { formatRunTime } from '@/lib/format'
import styles from './MovieMeta.module.css'

/**
 * The facts under a film title, laid out the same everywhere: the rating pill, language and running time on one line, and the
 * genre on the line below. Each piece stays whole when the space is narrow, so a pill is never split from its text and a
 * separator never ends up alone at the start or end of a line.
 */
export function MovieMeta({ movie, className }: { movie: MovieSummary; className?: string }) {
  const run = formatRunTime(movie.runTimeMinutes)
  const facts = [movie.language, run].filter(Boolean)
  return (
    <div className={cx(styles.meta, className)}>
      <p className={styles.line}>
        {movie.rating && <Badge tone="warning">{movie.rating}</Badge>}
        {facts.map((fact) => (
          <span key={fact} className={styles.fact}>
            {fact}
          </span>
        ))}
      </p>
      {movie.genre && <p className={styles.genre}>{movie.genre}</p>}
    </div>
  )
}
