import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router'
import { movieQuery, scheduleQuery } from '@/api/queries'
import { Page } from '@/components/layout/Page'
import { EmptyState, QueryState, SkeletonShowtimeRow } from '@/components/ui'
import type { Showtime } from '@/api/types'
import type { SessionRef } from '@/config/routes'
import { bookingEntryHref } from '@/features/booking/bookingEntry'
import { MovieRow, ShowtimesView, type Format } from './ShowtimesView'

function Row(props: Omit<Parameters<typeof MovieRow>[0], 'detail'>) {
  const detail = useQuery(movieQuery(props.movie.id))
  return <MovieRow {...props} detail={detail.data} />
}

export default function ShowtimesPage() {
  const [params, setParams] = useSearchParams()
  const query = useQuery({
    ...scheduleQuery({ date: params.get('date') ?? undefined }),
    placeholderData: keepPreviousData,
  })
  const format = (params.get('format') ?? 'all') as Format
  // A VIP showtime goes straight to the seat map; any other opens the movie page's booking section with the date and time chosen.
  const seatsHref = (ref: SessionRef, session: Showtime) => bookingEntryHref(session, ref)

  return (
    <>
      <Page title="Movie Showtimes" bare>
        <QueryState
          query={query}
          loading={
            <div aria-hidden="true" style={{ display: 'grid', gap: 'var(--space-4)' }}>
              <SkeletonShowtimeRow />
              <SkeletonShowtimeRow />
              <SkeletonShowtimeRow />
            </div>
          }
          isEmpty={(data) => data.dates.length === 0}
          empty={<EmptyState title="No showtimes are scheduled" />}
        >
          {(data) => (
            <ShowtimesView
              schedule={data}
              format={format}
              seatsHref={seatsHref}
              onFilter={(key, value) =>
                setParams(
                  (current) => {
                    current.set(key, value)
                    return current
                  },
                  { replace: true },
                )
              }
              renderRow={(row) => (
                <Row key={`${row.movie.id}-${data.date}`} {...row} date={data.date ?? ''} />
              )}
            />
          )}
        </QueryState>
      </Page>
    </>
  )
}
