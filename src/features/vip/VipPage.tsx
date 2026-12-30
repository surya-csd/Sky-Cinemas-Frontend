import { useQuery } from '@tanstack/react-query'
import { Crown } from 'lucide-react'
import { Link } from 'react-router'
import { scheduleQuery, vipQuery } from '@/api/queries'
import entry from '@/assets/design/vip-entry.jpg'
import hero from '@/assets/design/vip-hero.jpg'
import seats from '@/assets/design/vip-seats.jpg'
import service from '@/assets/design/vip-service.jpg'
import { Page } from '@/components/layout/Page'
import { ArrowLink, Badge, ButtonLink, EmptyState, PageBanner, QueryState } from '@/components/ui'
import { paths, toMovie } from '@/config/routes'
import { Poster } from '@/features/movies/Poster'
import { MovieGridSkeleton } from '@/features/movies/MovieGrid'
import { SnapshotNotice } from '@/features/movies/SnapshotNotice'
import { formatTime } from '@/lib/format'
import { isVipSession } from '@/lib/sessions'
import styles from './VipPage.module.css'

const features = [
  { title: 'Luxury, From Start to Finish', text: 'Private lounge access, dedicated entry, and calm pre-show ambiance.', image: entry },
  { title: 'The Most Comfortable Seats', text: 'Spacious full-recline leather armchairs with adjustable legrests and side tables.', image: seats },
  { title: 'VIP Concession, Just for You', text: 'Order gourmet snacks and drinks delivered directly to your VIP seat.', image: service },
]

export default function VipPage() {
  const movies = useQuery(vipQuery)
  const schedule = useQuery(scheduleQuery())
  const nextVip = (movieId: string) =>
    schedule.data?.movies.find((row) => row.movie.id === movieId)?.sessions.find(isVipSession)

  return (
    <Page
      title="VIP Experience"
      bare
      lead={
      <PageBanner
        hero
        image={hero}
        eyebrow="SKY VIP Lounge"
        title="Luxury, From Start to Finish"
        aside={<ButtonLink to={`${paths.showtimes}?format=vip`}>Find Shows</ButtonLink>}
      >
        From the private VIP lounge entrance to full-recline leather armchairs and in-seat concession service, every
        detail is crafted for unhurried comfort at Dalal Complex, Salmiya.
      </PageBanner>
      }
    >


      <ul className={styles.features}>
        {features.map((feature) => (
          <li key={feature.title}>
            <img src={feature.image} alt="" loading="lazy" />
            <div>
              <h2>{feature.title}</h2>
              <p>{feature.text}</p>
            </div>
          </li>
        ))}
      </ul>

      <section>
        <div className={styles.head}>
          <h2>Showing In VIP</h2>
          <ArrowLink to={`${paths.showtimes}?format=vip`}>See all</ArrowLink>
        </div>
        <QueryState
          query={movies}
          loading={<MovieGridSkeleton count={4} />}
          isEmpty={(data) => data.movies.length === 0}
          empty={<EmptyState title="No VIP shows are scheduled" />}
        >
          {(data) => (
            <>
              <SnapshotNotice asOf={data.snapshotAsOf} />
              <ul className={styles.movies}>
                {data.movies.map((movie) => {
                  const session = nextVip(movie.id)
                  return (
                    <li key={movie.id}>
                      <Link to={toMovie(movie.id)}>
                        <span className={styles.art}>
                          <Poster src={movie.posterUrl} title={movie.title} />
                          <span className={styles.crown}>
                            <Crown size={12} aria-hidden="true" /> VIP
                          </span>
                          {movie.rating && (
                            <span className={styles.rating}>
                              <Badge tone="warning">{movie.rating}</Badge>
                            </span>
                          )}
                          {session && <span className={styles.time}>{formatTime(session.startsAt)} VIP</span>}
                          <span className={styles.reveal}>
                            <span className={styles.book}>Book VIP</span>
                            <span className={styles.more}>Movie details</span>
                          </span>
                        </span>
                        <strong>{movie.title}</strong>
                        <small>{[movie.genre, movie.language].filter(Boolean).join(' • ')}</small>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </>
          )}
        </QueryState>
      </section>
    </Page>
  )
}
