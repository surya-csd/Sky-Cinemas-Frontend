import { useQueries, useQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, Play } from 'lucide-react'
import { useEffect, useState } from 'react'
import { homeBannersQuery, movieQuery, nowShowingQuery } from '@/api/queries'
import type { HeroBanner, MovieSummary } from '@/api/types'
import { Button, ButtonLink, ErrorState, SkeletonBanner } from '@/components/ui'
import { cx } from '@/components/ui/cx'
import { toMovie, toBookTickets } from '@/config/routes'
import { WatchTrailer } from '@/features/movies/WatchTrailer'
import { formatRunTime } from '@/lib/format'
import { posterOrFallback, swapToFallbackPoster } from '@/lib/posterFallback'
import styles from './Hero.module.css'

interface Slide {
  key: string
  image: string
  /** Posters are portrait, so they are used as a blurred backdrop with the poster beside it. */
  isPoster: boolean
  movie?: MovieSummary
  linkUrl?: string | null
  movieId?: string | null
}

/** Admin Panel banners first. Without any, the current movies are featured instead. */
function toSlides(banners: HeroBanner[], movies: MovieSummary[]): Slide[] {
  if (banners.length > 0) {
    return banners.map((banner) => ({
      key: banner.id,
      image: banner.imageUrl,
      isPoster: false,
      // Only the film the server itself linked the banner to; never a guess by position.
      movie: movies.find((movie) => movie.id === banner.movieId),
      movieId: banner.movieId,
      linkUrl: banner.linkUrl,
    }))
  }
  return movies.slice(0, 4).map((movie) => ({ key: movie.id, image: movie.posterUrl, isPoster: true, movie, movieId: movie.id }))
}

/** The service stores some titles in capitals. Those are shown in title case, as in the design; mixed-case titles are left alone. */
const minor = new Set(['a', 'an', 'and', 'for', 'of', 'the', 'in', 'on', 'to'])
function displayTitle(title: string): string {
  if (title !== title.toUpperCase()) return title
  return title
    .toLowerCase()
    .replace(/[^\s-]+/g, (word, offset: number) => (offset > 0 && minor.has(word) ? word : word.charAt(0).toUpperCase() + word.slice(1)))
}

function Caption({ slide }: { slide: Slide }) {
  // The film the banner opens, from the now-showing list or (for a coming-soon or unlisted film) from its own detail. Fetched for both,
  // so the title and details never appear a moment after the button.
  const filmId = slide.movie?.id ?? slide.movieId ?? ''
  const detail = useQuery({ ...movieQuery(filmId), enabled: filmId !== '' })
  const movie = slide.movie ?? detail.data?.movie

  if (!movie && filmId !== '' && detail.isPending) {
    return (
      <div className={styles.actions} aria-hidden="true">
        <span className={styles.captionWait} />
      </div>
    )
  }

  if (!movie) {
    return (
      <div className={styles.actions}>
        {slide.movieId && <ButtonLink to={toMovie(slide.movieId)}>View movie</ButtonLink>}
        {slide.linkUrl && (
          <a href={slide.linkUrl} target="_blank" rel="noreferrer" className={styles.link}>
            Open promotion
          </a>
        )}
      </div>
    )
  }
  return (
    <>
      {/* Only what the service tells us: whether the film is in the coming-soon list or on the schedule. */}
      {detail.data && (
        <p className={styles.badges}>
          <span className={styles.tagGold}>{detail.data.status === 'coming-soon' ? 'Coming Soon' : 'Now Showing'}</span>
        </p>
      )}
      <h2 className={styles.title}>{displayTitle(movie.title)}</h2>
      <p className={styles.facts}>
        {[movie.genre, movie.openingDate?.slice(0, 4), formatRunTime(movie.runTimeMinutes)].filter(Boolean).join(' • ')}{' '}
        {movie.rating && <span className={styles.ratingPill}>{movie.rating}</span>}
      </p>
      {movie.language && <p className={styles.language}>{movie.language}</p>}
      {detail.data?.synopsis && <p className={styles.synopsis}>{detail.data.synopsis}</p>}
      <div className={styles.actions}>
        {detail.data?.status === 'coming-soon' ? (
          <ButtonLink to={toMovie(movie.id)}>View movie</ButtonLink>
        ) : (
          <ButtonLink to={toBookTickets(movie.id)}>
            <Play size={15} aria-hidden="true" /> Book Now
          </ButtonLink>
        )}
        <WatchTrailer trailerId={movie.trailerId} movieId={movie.id} title={movie.title} />
      </div>
    </>
  )
}

/** Time each banner stays up. The rotation never pauses (hover and focus included); picking a slide by hand restarts the count. */
const heroSlideMs = 5_000

export function Hero() {
  const banners = useQuery(homeBannersQuery)
  const movies = useQuery(nowShowingQuery)
  const [index, setIndex] = useState(0)

  // A banner that opens a film is shown only when that film really exists: in the now-showing list, or (for coming soon) as a film record
  // with a title. A banner whose film cannot be found is hidden. Banners that are not tied to a film (plain promotions) are kept.
  const bannerList = banners.data?.hero ?? []
  const movieList = movies.data?.movies ?? []
  const unlisted = [...new Set(bannerList.flatMap((banner) => (banner.movieId && !movieList.some((movie) => movie.id === banner.movieId) ? [banner.movieId] : [])))]
  const lookups = useQueries({ queries: unlisted.map((id) => ({ ...movieQuery(id), retry: false })) })
  const checking = lookups.some((lookup) => lookup.isPending)
  const known = new Set(unlisted.filter((_, i) => Boolean(lookups[i]?.data?.movie?.title)))
  const usable = bannerList.filter((banner) => !banner.movieId || movieList.some((movie) => movie.id === banner.movieId) || known.has(banner.movieId))
  const slides = toSlides(usable, movieList)
  const count = slides.length
  const current = slides[index % Math.max(count, 1)]

  useEffect(() => {
    if (count < 2 || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const timer = setTimeout(() => setIndex((value) => (value + 1) % count), heroSlideMs)
    return () => clearTimeout(timer)
  }, [index, count])

  // Wait for both lists before drawing the first slide. Drawing it as soon as the banners arrive showed only a "View movie" button,
  // and the title and details popped in later when the film list finished.
  if (banners.isPending || movies.isPending || checking) return <SkeletonBanner />

  if (!current) {
    const failed = banners.isError && movies.isError
    return failed ? (
      <ErrorState
        message="Promotions could not be loaded."
        onRetry={() => {
          void banners.refetch()
          void movies.refetch()
        }}
      />
    ) : null
  }

  return (
    <section
      aria-label="Promotions"
      className={cx(styles.hero, current.isPoster ? styles.posterHero : styles.bannerHero)}
    >
      {current.isPoster ? (
        <>
          <img src={posterOrFallback(current.image)} onError={swapToFallbackPoster} alt="" className={cx(styles.backdrop, styles.poster)} />
          <img src={posterOrFallback(current.image)} onError={swapToFallbackPoster} alt="" className={styles.keyArt} />
          <div className={styles.caption}>
            <Caption slide={current} />
          </div>
          {count > 1 && (
                  <div className={styles.picker}>
                    <Button variant="ghost" className={styles.arrowBtn} aria-label="Previous promotion" onClick={() => setIndex((index - 1 + count) % count)}>
                      <ChevronLeft size={16} />
                    </Button>
                    {slides.map((slide, i) => (
                      <button
                        key={slide.key}
                        type="button"
                        className={cx(styles.thumb, i === index % count && styles.active)}
                        aria-label={`Show ${slide.movie?.title ?? `promotion ${i + 1}`}`}
                        aria-current={i === index % count}
                        onClick={() => setIndex(i)}
                      >
                        <img src={posterOrFallback(slide.image)} onError={swapToFallbackPoster} alt="" />
                        <span>{slide.movie?.title ?? `Promotion ${i + 1}`}</span>
                      </button>
                    ))}
                    <Button variant="ghost" className={styles.arrowBtn} aria-label="Next promotion" onClick={() => setIndex((index + 1) % count)}>
                      <ChevronRight size={16} />
                    </Button>
                  </div>
                )}
        </>
      ) : (
        <>
          <div className={styles.frame}>
          <img src={current.image} onError={swapToFallbackPoster} alt={current.movie?.title ?? ""} className={styles.bannerImage} />
          <div className={styles.bannerCaption}>
            <Caption slide={current} />
          </div>
          {count > 1 && (
                  <div className={styles.picker}>
                    <Button variant="ghost" className={styles.arrowBtn} aria-label="Previous promotion" onClick={() => setIndex((index - 1 + count) % count)}>
                      <ChevronLeft size={16} />
                    </Button>
                    {slides.map((slide, i) => (
                      <button
                        key={slide.key}
                        type="button"
                        className={cx(styles.thumb, i === index % count && styles.active)}
                        aria-label={`Show ${slide.movie?.title ?? `promotion ${i + 1}`}`}
                        aria-current={i === index % count}
                        onClick={() => setIndex(i)}
                      >
                        <img src={posterOrFallback(slide.image)} onError={swapToFallbackPoster} alt="" />
                        <span>{slide.movie?.title ?? `Promotion ${i + 1}`}</span>
                      </button>
                    ))}
                    <Button variant="ghost" className={styles.arrowBtn} aria-label="Next promotion" onClick={() => setIndex((index + 1) % count)}>
                      <ChevronRight size={16} />
                    </Button>
                  </div>
                )}
          </div>
        </>
      )}
    </section>
  )
}
