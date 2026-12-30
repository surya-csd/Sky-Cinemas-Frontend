import { useQuery } from '@tanstack/react-query'
import { ChevronsLeft, ChevronsRight, Info, Trophy } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import bannerArt from '@/assets/design/top10-banner.jpg'
import { movieQuery } from '@/api/queries'
import { Button, ButtonLink, Chips, EmptyState, Modal, Panel, SelectField } from '@/components/ui'
import { cx } from '@/components/ui/cx'
import { toMovie, toBookTickets, paths } from '@/config/routes'
import { WatchTrailer } from './WatchTrailer'
import { HoverPop } from './HoverPop'
import { useHoverIntent } from './useHoverIntent'
import { Poster } from './Poster'
import styles from './TopTen.module.css'

export interface RankedMovie {
  rank: number
  title: string
  genre: string
  posterUrl: string
  gross: string
  /** Set when the film is in the SKY listings. */
  movieId?: string
  playing: boolean
  /** Set (with movieId) when SKY lists the film as coming soon: it has its own details page and trailer. */
  upcoming?: boolean
  trailerId?: string | null
  /** What the chart file knows, for the details dialog of a film SKY does not list at all. */
  info?: ChartInfo
}

export interface ChartInfo {
  year?: string
  rated?: string
  runtime?: string
  plot?: string
  imdbRating?: string
}

export interface TopTen {
  week: string
  updated: string
  total: string
  movies: RankedMovie[]
  /** Whether the now-showing list the SKY availability comes from has loaded. */
  availability?: 'loading' | 'ready' | 'error'
}

/** The film's facts from the chart, in this site's own dialog, for a film SKY does not list (so it has no page of its own). */
function ChartDialog({ movie, open, onClose }: { movie: RankedMovie; open: boolean; onClose: () => void }) {
  const info = movie.info
  const facts = [info?.year, info?.rated, info?.runtime, movie.genre].filter(Boolean).join(' • ')
  return (
    <Modal open={open} title={movie.title} onClose={onClose}>
      <div className={styles.dialogBody}>
        <div className={styles.dialogPoster}>
          <Poster src={movie.posterUrl} title={movie.title} />
        </div>
        <div>
          <p className={styles.dialogFacts}>{facts}</p>
          {info?.imdbRating && <p className={styles.dialogFacts}>IMDb rating: {info.imdbRating}/10</p>}
          {movie.gross && <p className={styles.dialogFacts}>Weekend gross: {movie.gross}</p>}
          {info?.plot ? <p>{info.plot}</p> : <p className={styles.dialogFacts}>No description is available for this film yet.</p>}
          <p className={styles.dialogFacts}>This film is not in the SKY Cinemas schedule at the moment.</p>
        </div>
      </div>
    </Modal>
  )
}

/**
 * The actions a ranked film gets, all inside this site. At SKY now: Book Now, Watch Trailer, Movie Details. Listed as coming soon:
 * Watch Trailer and Movie Details (its page). Not listed at all: Watch Trailer (the trailer the weekly chart build found, in this site's trailer
 * modal) and Movie Details (a dialog with the chart's facts). A film with no trailer found gets no trailer button rather than a dead one.
 */
function Actions({ movie, loading = false, onDetails }: { movie: RankedMovie; loading?: boolean; onDetails: () => void }) {
  const id = movie.movieId ?? ''
  if (movie.playing && id) {
    return (
      <div className={styles.links}>
        <ButtonLink to={toBookTickets(id)} className={styles.bookLink}>Book Now</ButtonLink>
        <WatchTrailer trailerId={null} movieId={id} title={movie.title} className={styles.iconLink} />
        <ButtonLink variant="info" to={toMovie(id)} className={styles.iconLink}>
          <Info size={15} aria-hidden="true" /> Info
        </ButtonLink>
      </div>
    )
  }
  if (loading) {
    return (
      <div className={styles.links} aria-busy="true">
        <Button disabled>Checking…</Button>
      </div>
    )
  }
  if (movie.upcoming && id) {
    return (
      <div className={styles.links}>
        <WatchTrailer trailerId={movie.trailerId ?? null} movieId={id} title={movie.title} className={styles.iconLink} />
        <ButtonLink variant="info" to={toMovie(id)} className={styles.iconLink}>
          <Info size={15} aria-hidden="true" /> Info
        </ButtonLink>
      </div>
    )
  }
  return (
    <div className={styles.links}>
      {movie.trailerId && <WatchTrailer trailerId={movie.trailerId} title={movie.title} className={styles.iconLink} />}
      <Button variant="info" className={styles.iconLink} onClick={onDetails} aria-label={`Info: ${movie.title}`}>
          <Info size={15} aria-hidden="true" /> Info
      </Button>
    </div>
  )
}

function RankedPop({ movie, onDetails }: { movie: RankedMovie; onDetails: () => void }) {
  const detail = useQuery({ ...movieQuery(movie.movieId ?? ''), enabled: Boolean(movie.movieId) && movie.playing, retry: false })
  const bookable = movie.playing && Boolean(movie.movieId)
  return (
    <HoverPop
      title={movie.title}
      facts={movie.genre}
      posterUrl={movie.posterUrl}
      synopsis={detail.data?.synopsis}
      bookHref={bookable ? toBookTickets(movie.movieId ?? '') : undefined}
      detailsHref={bookable || movie.upcoming ? toMovie(movie.movieId ?? '') : undefined}
      movieId={bookable || movie.upcoming ? movie.movieId : undefined}
      trailerId={bookable ? null : (movie.trailerId ?? null)}
      onDetails={bookable || movie.upcoming ? undefined : onDetails}
    />
  )
}

export function Ranked({ movie, expanding = false, loading = false }: { movie: RankedMovie; expanding?: boolean; loading?: boolean }) {
  const [active, setActive] = useState(false)
  const intent = useHoverIntent()
  // The synopsis is requested only once the card is opened, and only for films in the SKY listings.
  const detail = useQuery({ ...movieQuery(movie.movieId ?? ''), enabled: expanding && active && movie.playing && Boolean(movie.movieId), retry: false })
  const bookable = movie.playing && Boolean(movie.movieId)
  const [infoOpen, setInfoOpen] = useState(false)

  const card = (
    <article
      className={cx(styles.card, styles.actionable, expanding && styles.expanding)}
      onMouseEnter={expanding ? () => setActive(true) : undefined}
      onFocus={expanding ? () => setActive(true) : undefined}
    >
      <Poster src={movie.posterUrl} title={movie.title} />
      <span className={styles.rank}>#{String(movie.rank).padStart(2, '0')}</span>
      {movie.gross && <span className={styles.gross}>{movie.gross}</span>}
      <div className={styles.caption}>
        <h3>{bookable ? <Link to={toMovie(movie.movieId ?? '')}>{movie.title}</Link> : movie.title}</h3>
        <p>{movie.genre}</p>
        {detail.data?.synopsis && <p className={styles.synopsis}>{detail.data.synopsis}</p>}
        {/* The cards that open the hover card get their buttons there; the big ones show theirs on hover or focus. */}
        {expanding ? (
          <Actions movie={movie} loading={loading} onDetails={() => setInfoOpen(true)} />
        ) : (
          // Touch screens cannot open the hover card, so these cards carry their own buttons there.
          <div className={styles.touchOnly}>
            <Actions movie={movie} loading={loading} onDetails={() => setInfoOpen(true)} />
          </div>
        )}
      </div>
    </article>
  )
  const dialog = infoOpen ? <ChartDialog movie={movie} open onClose={() => setInfoOpen(false)} /> : null
  if (expanding) {
    return (
      <>
        {card}
        {dialog}
      </>
    )
  }

  return (
    <div className={styles.slot} {...intent.handlers}>
      {card}
      {intent.active && <RankedPop movie={movie} onDetails={() => setInfoOpen(true)} />}
      {dialog}
    </div>
  )
}

/** The top three: equal cards that open one at a time, the others making room. */
export function Leaders({ movies, loading = false }: { movies: RankedMovie[]; loading?: boolean }) {
  return (
    <div className={styles.leaders}>
      {movies.map((movie) => (
        <Ranked key={movie.rank} movie={movie} expanding loading={loading} />
      ))}
    </div>
  )
}

/** All ten on one row that scrolls sideways. Cards open the same hover card as the full list. */
export function Strip({ movies, loading = false }: { movies: RankedMovie[]; loading?: boolean }) {
  const track = useRef<HTMLDivElement>(null)
  const [atEnd, setAtEnd] = useState(false)

  useEffect(() => {
    const element = track.current
    if (!element) return undefined
    const update = () => setAtEnd(element.scrollLeft + element.clientWidth >= element.scrollWidth - 8)
    update()
    element.addEventListener('scroll', update, { passive: true })
    return () => element.removeEventListener('scroll', update)
  }, [])

  const scroll = () => {
    const element = track.current
    if (!element) return
    if (atEnd) element.scrollTo({ left: 0, behavior: 'smooth' })
    else element.scrollBy({ left: element.clientWidth * 0.8, behavior: 'smooth' })
  }

  return (
    <div className={styles.stripWrap}>
      <button type="button" className={styles.scrollCue} onClick={scroll}>
        {atEnd ? (
          <>
            <ChevronsLeft size={18} aria-hidden="true" /> Back to #01
          </>
        ) : (
          <>
            Scroll for more <ChevronsRight size={18} aria-hidden="true" className={styles.cueArrows} />
          </>
        )}
      </button>
      <div ref={track} className={styles.strip} role="list" aria-label="Top 10 movies">
        {movies.map((movie) => (
          <div key={movie.rank} role="listitem" className={styles.stripItem}>
            <Ranked movie={movie} expanding loading={loading} />
          </div>
        ))}
      </div>
    </div>
  )
}

/** `chart` is null while no box office source is connected. */
export function TopTenView({ chart }: { chart: TopTen | null }) {
  const [filter, setFilter] = useState<'all' | 'playing' | 'soon'>('all')
  const [genre, setGenre] = useState('')
  const movies = (chart?.movies ?? []).filter(
    (m) => (filter === 'all' || (filter === 'playing') === m.playing) && (!genre || m.genre === genre),
  )
  const loading = chart?.availability === 'loading'
  // With a filter on, the three-and-seven split makes no sense (it can leave the top-three row empty or with one stretched card),
  // so the matches are shown as one evenly sized grid, whatever their rank.
  const filtered = filter !== 'all' || genre !== ''
  const genres = [...new Set(chart?.movies.map((m) => m.genre))]

  return (
    <>
      <header className={styles.banner}>
        <img src={bannerArt} alt="" className={styles.art} />
        <div className={styles.bannerText}>
          <p className={styles.pill}>
            <Trophy size={14} aria-hidden="true" /> Box office highlights <span aria-hidden="true">•</span> {chart ? chart.week : 'This week'}
          </p>
          <h1>Top 10 U.S. Movies</h1>
          <p className={styles.lead}>
            This week's highest-grossing theatrical releases — now screening in Barco Laser, Dolby Atmos, and VIP Luxury Lounge at
            Dalal Complex, Salmiya.
          </p>
        </div>
        {chart && chart.total && (
          <dl className={styles.stats}>
            <div>
              <dt>Top 10 Weekend</dt>
              <dd>{chart.total}</dd>
            </div>
            <div>
              <dt>Playing at SKY</dt>
              <dd>{`${chart.movies.filter((m) => m.playing).length} / ${chart.movies.length}`}</dd>
            </div>
          </dl>
        )}
      </header>

      <Panel edge="violet" className={styles.filters}>
        <Chips
          label="Availability"
          value={filter}
          options={[
            { value: 'all', label: 'All Top 10' },
            { value: 'playing', label: 'Now Playing at SKY' },
            { value: 'soon', label: 'Coming Soon' },
          ]}
          onChange={setFilter}
        />
        <SelectField label="Genre" placeholder="All Genres" value={genre} disabled={!chart} options={genres.map((g) => ({ value: g, label: g }))} onChange={(e) => setGenre(e.target.value)} />
      </Panel>

      {!chart ? (
        <EmptyState title="The box office chart is not available yet">
          <p>
            See what is playing on the <Link to={paths.movies}>Movies</Link> page.
          </p>
        </EmptyState>
      ) : (
        filtered ? (
          <section aria-live="polite">
            <div className={styles.head}>
              <h2>
                {filter === 'playing' ? 'Now playing at SKY' : filter === 'soon' ? 'Coming soon to SKY' : 'Top 10'}
                {genre ? ` · ${genre}` : ''} ({movies.length})
              </h2>
              {chart.updated && <span>Updated {chart.updated}</span>}
            </div>
            {movies.length === 0 ? (
              <EmptyState title="No Top 10 movie matches these filters">
                <p>
                  {filter === 'playing'
                    ? 'None of this week’s Top 10 is showing at SKY right now.'
                    : filter === 'soon'
                      ? 'Every film in this week’s Top 10 is already showing at SKY.'
                      : 'No film in this week’s Top 10 has this genre.'}
                </p>
                <Button
                  variant="secondary"
                  onClick={() => {
                    setFilter('all')
                    setGenre('')
                  }}
                >
                  Show all Top 10
                </Button>
              </EmptyState>
            ) : (
              <div className={styles.rest}>
                {movies.map((m) => (
                  <Ranked key={m.rank} movie={m} loading={loading} />
                ))}
              </div>
            )}
          </section>
        ) : (
          <>
            <section>
              <div className={styles.head}>
                <h2>Top 3 Box Office Leaders</h2>
                {chart.updated && <span>Updated {chart.updated}</span>}
              </div>
              <Leaders movies={movies.filter((m) => m.rank <= 3)} loading={loading} />
            </section>
            <section>
              <h2>Ranks #04 – #10</h2>
              <div className={styles.rest}>
                {movies.filter((m) => m.rank > 3).map((m) => (
                  <Ranked key={m.rank} movie={m} loading={loading} />
                ))}
              </div>
            </section>
          </>
        )
      )}
    </>
  )
}
