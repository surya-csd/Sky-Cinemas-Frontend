import { Clapperboard } from 'lucide-react'
import { cx } from '@/components/ui/cx'
import styles from './WatchTrailer.module.css'
import { TrailerButton } from './TrailerButton'

/** The indigo "Watch Trailer" button. It always opens the trailer in a modal; films without a known id are looked up on first use. */
export function WatchTrailer({ trailerId, title, movieId, className }: { trailerId: string | null; title: string; movieId?: string; className?: string }) {
  return (
    <TrailerButton className={cx(styles.trailer, className)} trailerId={trailerId} movieId={movieId} title={title}>
      <Clapperboard size={15} aria-hidden="true" /> Watch Trailer
    </TrailerButton>
  )
}
