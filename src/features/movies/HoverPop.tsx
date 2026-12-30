import { Crown, Info, Play } from 'lucide-react'
import { useLayoutEffect, useRef } from 'react'
import { Link } from 'react-router'
import { Badge } from '@/components/ui'
import { cx } from '@/components/ui/cx'
import styles from './HoverPop.module.css'
import { Poster } from './Poster'
import { WatchTrailer } from './WatchTrailer'

interface Props {
  title: string
  facts: string
  rating?: string
  posterUrl: string
  synopsis?: string | null
  /** Missing for films that cannot be booked, for example upcoming ones. */
  bookHref?: string
  detailsHref?: string
  /** For a film SKY does not list: Details opens this site's own dialog instead of a page. */
  onDetails?: () => void
  trailerId?: string | null
  movieId?: string
  /** VIP lounge treatment: gold frame, a light sweep and a lounge tag. */
  vip?: boolean
}

/**
 * The card that opens over a poster on hover or focus: artwork, title, facts, actions, synopsis.
 * It slides sideways when it would run past the edge of the screen.
 */
export function HoverPop({ title, facts, rating, posterUrl, synopsis, bookHref, detailsHref, onDetails, trailerId = null, movieId, vip = false }: Props) {
  const ref = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    const margin = 16
    const { left, right } = element.getBoundingClientRect()
    const width = document.documentElement.clientWidth
    const shift = left < margin ? margin - left : right > width - margin ? width - margin - right : 0
    element.style.setProperty('--shift', `${shift}px`)
  }, [])

  return (
    <div ref={ref} className={cx(styles.pop, vip && styles.vipPop)} data-testid="movie-pop">
      {detailsHref ? (
        <Link to={detailsHref} className={styles.art} tabIndex={-1} aria-hidden="true">
          <Poster src={posterUrl} title={title} />
        </Link>
      ) : (
        <div className={styles.art}>
          <Poster src={posterUrl} title={title} />
        </div>
      )}
      <div className={styles.body}>
        {vip && (
          <p className={styles.vipTag}>
            <Crown size={12} aria-hidden="true" /> VIP Luxury Lounge
          </p>
        )}
        <h3 className={styles.title}>{title}</h3>
        <p className={styles.facts}>
          {facts} {rating && <Badge tone="warning">{rating}</Badge>}
        </p>
        <div className={styles.actions}>
          {bookHref && (
            <Link to={bookHref} className={styles.play}>
              <Play size={15} aria-hidden="true" fill="currentColor" /> {vip ? 'Book VIP' : 'Book Now'}
            </Link>
          )}
          <WatchTrailer trailerId={trailerId} movieId={movieId} title={title} className={styles.trailerBtn} />
          {onDetails && (
            <button type="button" onClick={onDetails} className={styles.info} aria-label={`Info: ${title}`}>
              <Info size={15} aria-hidden="true" /> Info
            </button>
          )}
          {detailsHref && (
            <Link to={detailsHref} className={styles.info} aria-label={`Info: ${title}`}>
              <Info size={15} aria-hidden="true" /> Info
            </Link>
          )}
        </div>
        {synopsis && <p className={styles.synopsis}>{synopsis}</p>}
      </div>
    </div>
  )
}
