import { useQuery } from '@tanstack/react-query'
import { comingSoonQuery, nowShowingQuery } from '@/api/queries'
import { loadChartFile, loadTopTen } from '@/api/mvc/topTen'
import { env } from '@/config/env'
import type { TopTen } from './TopTenView'

const normal = (title: string) => title.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, ' ').trim()

/**
 * Which Top 10 titles are on at SKY. The chart carries no SKY id, so a film is matched by its normalised title against the live
 * now-showing list. A title that appears twice in that list, or a listing without an id, is left out rather than guessed at,
 * so a Book Now button can never open the wrong film.
 */
export function matchShowing(titles: string[], listings: { id: string; title: string }[]): Map<string, string> {
  const counts = new Map<string, number>()
  for (const listing of listings) counts.set(normal(listing.title), (counts.get(normal(listing.title)) ?? 0) + 1)
  const byTitle = new Map<string, string>()
  for (const listing of listings) {
    const key = normal(listing.title)
    if (listing.id && key && counts.get(key) === 1) byTitle.set(key, listing.id)
  }
  return new Map(titles.flatMap((title) => (byTitle.has(normal(title)) ? [[title, byTitle.get(normal(title)) as string] as [string, string]] : [])))
}

/**
 * The weekly Top 10 U.S. chart. The old server's own chart (its IMDb job) is used when it has rows; otherwise the chart file built by
 * scripts/build-top10.mjs. Films that are in the SKY listings are marked so they can be booked.
 */
export function useChart(): TopTen | null {
  const chart = useQuery({
    queryKey: ['top-ten'],
    queryFn: async ({ signal }) => (env.mvcBookingHandoff ? await loadTopTen({ signal }) : null) ?? (await loadChartFile({ signal })),
    staleTime: 10 * 60_000,
    retry: false,
  })
  const showing = useQuery(nowShowingQuery)
  const upcoming = useQuery(comingSoonQuery)
  if (!chart.data) return null
  const titles = chart.data.movies.map((movie) => movie.title)
  const matched = matchShowing(titles, showing.data?.movies ?? [])
  const soon = matchShowing(titles, upcoming.data?.movies ?? [])
  const trailers = new Map((upcoming.data?.movies ?? []).map((movie) => [movie.id, movie.trailerId]))
  return {
    ...chart.data,
    availability: showing.isPending ? 'loading' : showing.isError ? 'error' : 'ready',
    movies: chart.data.movies.map((movie) => {
      const movieId = matched.get(movie.title)
      if (movieId) return { ...movie, movieId, playing: true }
      // Not on now: if SKY lists it as coming soon, it has its own page (details and trailer) on this site.
      const upcomingId = soon.get(movie.title)
      return upcomingId ? { ...movie, movieId: upcomingId, upcoming: true, trailerId: trailers.get(upcomingId) ?? movie.trailerId ?? null } : movie
    }),
  }
}
