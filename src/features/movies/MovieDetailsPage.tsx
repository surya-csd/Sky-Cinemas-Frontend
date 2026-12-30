import { useQuery } from '@tanstack/react-query'
import { useParams } from 'react-router'
import { toApiError } from '@/api/errors'
import { homeBannersQuery, movieQuery, nowShowingQuery } from '@/api/queries'
import type { MovieDetail } from '@/api/types'
import { NotFoundPage } from '@/app/errorPages'
import { ProfileAvatar } from '@/components/layout/ProfileAvatar'
import { Container } from '@/components/layout/Container'
import { FocusHeader } from '@/components/layout/FocusHeader'
import { Badge, QueryState, Skeleton, SkeletonButton, SkeletonImage, SkeletonText, Stepper } from '@/components/ui'
import { cx } from '@/components/ui/cx'
import { paths } from '@/config/routes'
import { bookingSteps, step } from '@/features/booking/steps'
import { formatDate } from '@/lib/format'
import { BookingPicker } from './BookingPicker'
import styles from './MovieDetailsPage.module.css'
import { movieFacts } from './movieFacts'
import { posterOrFallback, swapToFallbackPoster } from '@/lib/posterFallback'
import { Poster } from './Poster'
import { SnapshotNotice } from './SnapshotNotice'
import { WatchTrailer } from './WatchTrailer'

/** The page's own shape while the film loads: poster, title, facts, synopsis, buttons, then the booking panel. */
function DetailsSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading movie details">
      <div className={styles.skeletonHero}>
        <Container className={styles.detailsSkeleton}>
          <SkeletonImage width="min(100%, 15rem)" />
          <div className={styles.skeletonCopy} aria-hidden="true">
            <Skeleton height="1.5rem" width="9rem" radius="var(--radius-pill)" />
            <Skeleton height="3rem" width="min(26rem, 90%)" radius="var(--radius-md)" />
            <Skeleton height="1rem" width="min(18rem, 70%)" radius="var(--radius-pill)" />
            <SkeletonText lines={4} />
            <SkeletonButton width="11rem" />
          </div>
        </Container>
      </div>
      <Container className={styles.body}>
        <Skeleton height="14rem" radius="var(--radius-lg)" />
      </Container>
    </div>
  )
}

/** The Admin Panel banner for this film. Same positional pairing as the home hero (see features/home/Hero.tsx). */
function useMovieBanner(movieId: string) {
  const banners = useQuery(homeBannersQuery)
  const movies = useQuery(nowShowingQuery)
  const list = banners.data?.hero ?? []
  const position = movies.data?.movies.findIndex((m) => m.id === movieId) ?? -1
  const byId = list.find((banner) => banner.movieId === movieId)
  return byId?.imageUrl ?? (position >= 0 && list[position]?.movieId === null ? list[position].imageUrl : undefined)
}

function Details({ detail }: { detail: MovieDetail }) {
  const { movie } = detail
  const banner = useMovieBanner(movie.id)
  const showing = detail.status === 'now-showing'
  const credits = [
    { label: 'Synopsis', text: detail.synopsis ?? '' },
    { label: 'Director', text: detail.directors.join(', ') },
    { label: 'Stars', text: detail.cast.join(', ') },
  ].filter((credit) => credit.text.length > 0)

  return (
    <>
      <div className={cx(styles.hero, banner && styles.hasBanner)}>
        <img src={banner ?? posterOrFallback(movie.posterUrl)} onError={swapToFallbackPoster} alt="" className={banner ? styles.bannerBackdrop : styles.backdrop} />
        <Container className={styles.layout}>
          <div className={styles.poster}>
            <Poster src={movie.posterUrl} title={movie.title} />
          </div>
          <div className={styles.copy}>
            <p className={styles.badges}>
              <Badge tone={showing ? 'success' : 'info'}>{showing ? 'Now Showing' : 'Coming Soon'}</Badge>
              {movie.rating && <Badge tone="warning">{movie.rating}</Badge>}
            </p>
            <h1 className={styles.title}>{movie.title}</h1>
            <p className={styles.facts}>{movieFacts(movie)}</p>
            {movie.openingDate && (
              <p className={styles.facts}>
                {showing ? 'Released' : 'Opens'} {formatDate(movie.openingDate)}
              </p>
            )}
            {credits.length > 0 && (
              <dl className={styles.info}>
                {credits.map((credit) => (
                  <div key={credit.label} className={styles.infoRow}>
                    <dt>{credit.label}</dt>
                    <dd className={credit.label === 'Synopsis' ? styles.synopsis : undefined}>{credit.text}</dd>
                  </div>
                ))}
              </dl>
            )}
            <div className={styles.actions}>
              <WatchTrailer trailerId={movie.trailerId} movieId={movie.id} title={movie.title} />
            </div>
          </div>
        </Container>
      </div>
      <Container className={styles.body}>
        <SnapshotNotice asOf={detail.snapshotAsOf} />
        {showing && <BookingPicker movieId={movie.id} />}
      </Container>
    </>
  )
}

export default function MovieDetailsPage() {
  const { movieId = '' } = useParams()
  const query = useQuery(movieQuery(movieId))

  if (query.isError && toApiError(query.error).status === 404) return <NotFoundPage />

  return (
    <>
      <title>{`${query.data?.movie.title ?? 'Movie details'} | SKY Cinemas`}</title>
      <FocusHeader
        back={{ to: paths.movies, label: 'Back to Movies' }}
        center={query.data?.status === 'now-showing' ? <Stepper steps={bookingSteps} current={step.movie} /> : undefined}
        right={<ProfileAvatar />}
      />
      <main>
        {query.data ? (
          <Details key={movieId} detail={query.data} />
        ) : (
          <Container className={styles.body}>
            <QueryState query={query} loading={<DetailsSkeleton />}>
              {() => null}
            </QueryState>
          </Container>
        )}
      </main>
    </>
  )
}
