import { queryOptions, type QueryClient } from '@tanstack/react-query'
import { env } from '@/config/env'
import { siteContent } from '@/content/site'
import { loadHomeBanners } from './banners'
import { isSignedIn } from './mvc/account'
import { wsCall } from './client'
import { operations } from './endpoints'
import { isVipSession } from '@/lib/sessions'
import { ApiError } from './errors'
import { fetchMovieInfo } from './movieInfo'
import { experienceFromPriceGroup, parseCategories, parseComingSoon, parseSessionGroups, parseShowDates, parseShowtimesByDate, toBizDate } from './wsParsers'
import type { MovieDetail, MovieList, MovieSummary, Schedule, Session, SiteContent, Showtime, TicketCategory } from './types'

const minutes = (count: number) => count * 60_000

/** Static text from the old website's layout; the live services have no operation for it. */
export const siteQuery = queryOptions({
  queryKey: ['site'],
  queryFn: async (): Promise<SiteContent> => siteContent,
  // Reading a cookie costs nothing, so it is re-read often instead of being remembered for the whole visit.
  staleTime: 5_000,
  refetchOnWindowFocus: 'always',
  refetchOnReconnect: true,
  refetchInterval: 60_000,
})

/** Admin Panel banner images, discovered from the live site (see api/banners.ts for the limits). */
export const homeBannersQuery = queryOptions({
  queryKey: ['home', 'banners'],
  queryFn: () => loadHomeBanners(),
  staleTime: minutes(10),
})

/**
 * Signed in means the legacy site's own sign-in cookies are present (loggedin=1 and UDID, set only by the server). This only drives what the
 * header shows; the server still checks the cookie on every request. The name is inside the encrypted UDID, so it is not shown.
 */
export const sessionQuery = queryOptions({
  queryKey: ['session'],
  queryFn: async (): Promise<Session> => ({ isAuthenticated: typeof document !== 'undefined' && isSignedIn(document.cookie), displayName: null }),
  staleTime: Infinity,
})

const datesQuery = queryOptions({
  queryKey: ['showtimes', 'dates'],
  queryFn: async ({ signal }) => parseShowDates(await wsCall(operations.showDates, { cinemaid: env.cinemaId }, signal)),
  staleTime: minutes(5),
})

/**
 * The films and sessions of one day. GetMovieShowtimeByDate does not say which sessions are VIP, so each film's sessions are also
 * read with GetSessionListShowTimes to get their price group (see experienceFromPriceGroup). If that second read fails, the
 * sessions are still listed, just without an experience.
 */
const dayQuery = (date: string) =>
  queryOptions({
    queryKey: ['showtimes', 'day', date],
    queryFn: async ({ signal }) => {
      const day = parseShowtimesByDate(await wsCall(operations.showtimesByDate, { cinemaId: env.cinemaId, bizDate: toBizDate(date) }, signal))
      return Promise.all(
        day.map(async (entry) => {
          try {
            const groups = parseSessionGroups(
              await wsCall(operations.sessionsByFilm, { cinemaid: env.cinemaId, bizdate: toBizDate(date), moviename: entry.movie.title }, signal),
            )
            return {
              ...entry,
              sessions: entry.sessions.map((session) => ({ ...session, experience: experienceFromPriceGroup(groups.get(session.sessionId) ?? null) })),
            }
          } catch {
            signal?.throwIfAborted()
            return entry
          }
        }),
      )
    },
    staleTime: minutes(1),
  })

const comingSoonDetailsQuery = queryOptions({
  queryKey: ['movies', 'coming-soon-details'],
  queryFn: async ({ signal }) =>
    parseComingSoon(await wsCall(operations.moviesByType, { Type: 'cs', MovieName: '', CinemaId: env.cinemaId }, signal)),
  staleTime: minutes(5),
})

/** Now showing = every film that has a session on any date the service currently publishes. */
const nowShowingFilms = async (client: QueryClient, signal?: AbortSignal): Promise<MovieSummary[]> => {
  const dates = await client.ensureQueryData(datesQuery)
  const days = await Promise.all(dates.map((date) => client.ensureQueryData(dayQuery(date))))
  const films = new Map<string, MovieSummary>()
  for (const day of days) for (const { movie } of day) if (!films.has(movie.id)) films.set(movie.id, movie)
  signal?.throwIfAborted()
  return [...films.values()]
}

export const nowShowingQuery = queryOptions({
  queryKey: ['movies', 'now-showing'],
  queryFn: async ({ client, signal }): Promise<MovieList> => ({ movies: await nowShowingFilms(client, signal), snapshotAsOf: null }),
  staleTime: minutes(5),
})

export const comingSoonQuery = queryOptions({
  queryKey: ['movies', 'coming-soon'],
  queryFn: async ({ client }): Promise<MovieList> => ({
    movies: (await client.ensureQueryData(comingSoonDetailsQuery)).map((detail) => detail.movie),
    snapshotAsOf: null,
  }),
  staleTime: minutes(5),
})

/** Films that have at least one VIP session on any published date. */
export const vipQuery = queryOptions({
  queryKey: ['movies', 'vip'],
  queryFn: async ({ client }): Promise<MovieList> => {
    const dates = await client.ensureQueryData(datesQuery)
    const days = await Promise.all(dates.map((date) => client.ensureQueryData(dayQuery(date))))
    const films = new Map<string, MovieSummary>()
    for (const day of days) {
      for (const { movie, sessions } of day) {
        if (sessions.some((session) => session.experience === 'VIP') && !films.has(movie.id)) films.set(movie.id, movie)
      }
    }
    return { movies: [...films.values()], snapshotAsOf: null }
  },
  staleTime: minutes(5),
})

/** Every date a film has sessions on, with those sessions (experience included). */
export const movieSessionsQuery = (movieId: string) =>
  queryOptions({
    queryKey: ['showtimes', 'film', movieId],
    queryFn: async ({ client }): Promise<{ date: string; sessions: Showtime[] }[]> => {
      const dates = await client.ensureQueryData(datesQuery)
      const days = await Promise.all(
        dates.map(async (date) => ({
          date,
          sessions: (await client.ensureQueryData(dayQuery(date))).find((entry) => entry.movie.id === movieId)?.sessions ?? [],
        })),
      )
      return days.filter((day) => day.sessions.length > 0)
    },
    staleTime: minutes(1),
  })

export const movieQuery = (id: string) =>
  queryOptions({
    queryKey: ['movies', 'detail', id],
    queryFn: async ({ client, signal }): Promise<MovieDetail> => {
      const upcoming = (await client.ensureQueryData(comingSoonDetailsQuery)).find((detail) => detail.movie.id === id)
      if (upcoming) return upcoming

      const films = await nowShowingFilms(client)
      const movie = films.find((film) => film.id === id)
      if (!movie) throw new ApiError('This film is not on the schedule.', 404, 'not_found')
      // The ASMX service sends no synopsis, director or cast for films that are already showing; the existing site's film page does.
      const info = await fetchMovieInfo(id, signal)
      return { movie, status: 'now-showing', ...info, snapshotAsOf: null }
    },
    staleTime: minutes(5),
  })

/** Only dates that really have showtimes; the service also publishes days with nothing on (the live site hides them). */
const activeDatesQuery = queryOptions({
  queryKey: ['showtimes', 'active-dates'],
  queryFn: async ({ client }): Promise<string[]> => {
    const dates = await client.ensureQueryData(datesQuery)
    const days = await Promise.all(dates.map(async (date) => ({ date, films: await client.ensureQueryData(dayQuery(date)) })))
    return days.filter((day) => day.films.some((entry) => entry.sessions.length > 0)).map((day) => day.date)
  },
  staleTime: minutes(1),
})

/** One upcoming VIP showtime with the film it belongs to. */
export interface VipShow {
  date: string
  movieId: string
  title: string
  session: Showtime
}

/** Every VIP showtime on the dates that have shows, soonest first, from the same live day lists the Showtimes page reads. */
export const vipShowsQuery = queryOptions({
  queryKey: ['showtimes', 'vip-shows'],
  queryFn: async ({ client }): Promise<VipShow[]> => {
    const dates = await client.ensureQueryData(activeDatesQuery)
    const days = await Promise.all(dates.map(async (date) => ({ date, films: await client.ensureQueryData(dayQuery(date)) })))
    return days
      .flatMap(({ date, films }) =>
        films.flatMap((entry) => entry.sessions.filter(isVipSession).map((session) => ({ date, movieId: entry.movie.id, title: entry.movie.title, session }))),
      )
      .sort((a, b) => a.session.startsAt.localeCompare(b.session.startsAt))
  },
  staleTime: minutes(1),
})

export const scheduleQuery = (filter: { date?: string; movieId?: string } = {}) =>
  queryOptions({
    queryKey: ['showtimes', filter.date ?? null, filter.movieId ?? null],
    queryFn: async ({ client }): Promise<Schedule> => {
      const allDates = await client.ensureQueryData(activeDatesQuery)
      // For one film, only the dates it actually has showtimes on are offered (the live site does the same).
      const filmDays = filter.movieId ? await client.ensureQueryData(movieSessionsQuery(filter.movieId)) : null
      const dates = filmDays ? filmDays.map((day) => day.date) : allDates
      const date = filter.date && dates.includes(filter.date) ? filter.date : (dates[0] ?? null)
      const day = date ? await client.ensureQueryData(dayQuery(date)) : []
      const movies = filter.movieId ? day.filter((entry) => entry.movie.id === filter.movieId) : day
      return { dates, date, movies, snapshotAsOf: null }
    },
    staleTime: minutes(1),
  })

export const categoriesQuery = (sessionId: string) =>
  queryOptions({
    queryKey: ['sessions', sessionId, 'categories'],
    queryFn: async ({ signal }): Promise<TicketCategory[]> =>
      parseCategories(await wsCall(operations.categories, { cinemaid: env.cinemaId, sessionId }, signal)),
    staleTime: minutes(1),
  })

