import { useQuery } from '@tanstack/react-query'
import { Crown, Info, Play } from 'lucide-react'
import { Link } from 'react-router'
import { movieQuery } from '@/api/queries'
import type { MovieSummary } from '@/api/types'
import { ButtonLink } from '@/components/ui'
import { cx } from '@/components/ui/cx'
import { toMovie, toBookTickets } from '@/config/routes'
import { formatDate, formatRunTime } from '@/lib/format'
import styles from './MovieCard.module.css'
import { MovieMeta } from './MovieMeta'
import { HoverPop } from './HoverPop'
import { useHoverIntent } from './useHoverIntent'
import { Poster } from './Poster'
import { WatchTrailer } from './WatchTrailer'

interface Props {
  movie: MovieSummary
  upcoming?: boolean
  /** The wide card with its details always visible. */
  featured?: boolean
  /** The VIP lounge listing: gold frame, crown badge and a cinematic hover. */
  vip?: boolean
}

function Pop({ movie, upcoming, vip }: { movie: MovieSummary; upcoming: boolean; vip: boolean }) {
  // The synopsis is only requested once somebody shows interest in the film.
  const detail = useQuery(movieQuery(movie.id))
  return (
    <HoverPop
      title={movie.title}
      facts={[movie.language, movie.genre, formatRunTime(movie.runTimeMinutes)].filter(Boolean).join(' • ')}
      rating={movie.rating}
      posterUrl={movie.posterUrl}
      synopsis={detail.data?.synopsis}
      bookHref={upcoming ? undefined : toBookTickets(movie.id)}
      detailsHref={toMovie(movie.id)}
      trailerId={movie.trailerId}
      movieId={movie.id}
      vip={vip}
    />
  )
}

export function MovieCard({ movie, upcoming = false, featured = false, vip = false }: Props) {
  const { active, handlers } = useHoverIntent()

  return (
    <div className={styles.slot} {...handlers}>
      <article className={cx(styles.card, featured && styles.featured, vip && styles.vipCard)}>
        {vip && (
          <span className={styles.vipBadge}>
            <Crown size={12} aria-hidden="true" /> VIP
          </span>
        )}
        <Link to={toMovie(movie.id)} tabIndex={-1} aria-hidden="true" className={styles.art}>
          <Poster src={movie.posterUrl} title={movie.title} />
        </Link>
        <div className={styles.info}>
          <h3 className={styles.title}>
            <Link to={toMovie(movie.id)}>{movie.title}</Link>
          </h3>
          <div className={styles.details}>
            <MovieMeta movie={movie} className={styles.facts} />
            {upcoming && movie.openingDate && <p className={styles.facts}>Opens {formatDate(movie.openingDate)}</p>}
            <div className={styles.actions}>
              {upcoming ? (
                <ButtonLink variant="info" to={toMovie(movie.id)}>
                  <Info size={14} aria-hidden="true" /> Info
                </ButtonLink>
              ) : (
                <ButtonLink to={toBookTickets(movie.id)}>
                  <Play size={14} aria-hidden="true" /> Book Now
                </ButtonLink>
              )}
              <WatchTrailer trailerId={movie.trailerId} movieId={movie.id} title={movie.title} className={styles.iconButton} />
            </div>
          </div>
        </div>
      </article>
      {active && !featured && <Pop movie={movie} upcoming={upcoming} vip={vip} />}
    </div>
  )
}
