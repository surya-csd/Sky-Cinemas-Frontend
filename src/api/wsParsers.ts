import type { MovieDetail, MovieSummary, Showtime, TicketCategory } from './types'
import { ApiError } from './errors'

/** Direct child element text, so a nested element with the same name is never picked up by mistake. */
export function field(parent: Element, name: string): string | null {
  for (const node of Array.from(parent.children)) {
    if (node.localName === name) return node.textContent?.trim() || null
  }
  return null
}

const children = (parent: Element | null | undefined, name: string): Element[] =>
  parent ? Array.from(parent.children).filter((node) => node.localName === name) : []

const first = (parent: Element, name: string): Element | null => children(parent, name)[0] ?? null

/** Poster files exist over HTTPS; the service answers with http:// URLs that browsers block on an HTTPS page. */
export const secureUrl = (url: string | null): string => (url ?? '').replace(/^http:\/\//i, 'https://')

/** Legacy rule (SkycinemasBAL.GetlanuageFromTitle): text between the first "[" and last "]", else English. */
export function languageFromTitle(title: string): string {
  const from = title.indexOf('[')
  const to = title.lastIndexOf(']')
  if (from >= 0 && to > from) return title.slice(from + 1, to).trim()
  return 'English'
}

const pad = (value: number | string) => String(value).padStart(2, '0')

/** "12/21/2026 12:30:00 PM" (M/d/yyyy h:mm:ss tt, as sent by the service) → "2026-12-21T12:30:00". */
export function parseServiceDateTime(value: string | null): string | null {
  const match = value?.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4}) (\d{1,2}):(\d{2}):(\d{2}) ?(AM|PM)?$/i)
  if (!match) return null
  const [month = '', day = '', year = '', hourText = '', minute = '', second = '', meridiem] = match.slice(1)
  let hour = Number(hourText)
  if (meridiem) {
    const pm = meridiem.toUpperCase() === 'PM'
    hour = (hour % 12) + (pm ? 12 : 0)
  }
  return `${year}-${pad(month)}-${pad(day)}T${pad(hour)}:${minute}:${second}`
}

const toNumber = (value: string | null): number | null => {
  if (value === null) return null
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

/** Every answer carries `<status><StatusID>`; 1 is success, 0 is "nothing found" or a service-side refusal. */
function statusOf(root: Element) {
  const status = first(root, 'status')
  return { ok: status ? field(status, 'StatusID') === '1' : false, description: status ? field(status, 'StatusDescription') : null }
}

/** GetMoviesShowDates → ["2026-12-21", ...] */
export function parseShowDates(root: Element): string[] {
  if (!statusOf(root).ok) return []
  const list = first(root, 'SessionDateList')
  return children(list, 'SessiondateApp')
    .map((item) => field(item, 'PassingDate'))
    .filter((value): value is string => value !== null && /^\d{8}/.test(value))
    .map((value) => `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}`)
}

export const toBizDate = (isoDate: string) => `${isoDate.replaceAll('-', '')}000000`

/**
 * The experience of a session, from the price group the live service reports for it (GetSessionListShowTimes).
 * Checked against the website's own showtime list (POST /movie_information/GetSessionData) for Avengers: Doomsday at Dalal Complex on
 * every date 2026-12-22..30 (80 sessions): every session the website lists as VIP has price group 0004; every one it lists as STANDARD
 * has 0002 (regular price) or 0007 (seen on 27 Dec, a Sunday). Any other code is not known, so the experience stays null instead of being guessed.
 */
export function experienceFromPriceGroup(code: string | null): 'VIP' | 'STANDARD' | null {
  if (code === '0004') return 'VIP'
  if (code === '0002' || code === '0007') return 'STANDARD'
  return null
}

/** GetSessionListShowTimes → session id → price group code. */
export function parseSessionGroups(root: Element): Map<string, string> {
  const groups = new Map<string, string>()
  for (const item of children(first(root, 'SessionDateTimeList'), 'SessiondateTimeApp')) {
    const id = field(item, 'Session_strID')
    const code = field(item, 'Price_strGroup_Code')
    if (id && code) groups.set(id, code)
  }
  return groups
}

/** GetMovieShowtimeByDate → films that have sessions that day. */
export function parseShowtimesByDate(root: Element): { movie: MovieSummary; sessions: Showtime[] }[] {
  if (!statusOf(root).ok) return []
  const items = children(first(root, 'Movieitems'), 'Movieitem')

  return items.flatMap((item) => {
    const id = field(item, 'Film_strCode')
    const title = field(item, 'Film_strTitle') ?? field(item, 'Movie_strName')
    if (!id || !title) return []

    const movie: MovieSummary = {
      id,
      title,
      language: languageFromTitle(title),
      genre: field(item, 'FilmCat_strName') ?? '',
      rating: field(item, 'Movie_strRating') ?? field(item, 'Film_strCensor') ?? '',
      runTimeMinutes: toNumber(field(item, 'Film_intDuration')),
      openingDate: null,
      posterUrl: secureUrl(field(item, 'Film_strURLforGraphic')),
      trailerId: null,
    }

    const sessions = children(first(item, 'movieshowtimes'), 'MovieShowTime').flatMap((entry): Showtime[] => {
      const sessionId = field(entry, 'Session_strID')
      const startsAt = parseServiceDateTime(field(entry, 'Session_dtmDate_Time'))
      if (!sessionId || !startsAt) return []
      return [{ sessionId, startsAt, screen: null, experience: null, seatsAvailable: toNumber(field(entry, 'Session_decSeats_Available')) }]
    })
    return [{ movie, sessions }]
  })
}

const youTubeId = (url: string | null): string | null => {
  const match = url?.match(/(?:v=|embed\/|youtu\.be\/)([\w-]{11})/)
  return match?.[1] ?? null
}

const splitPeople = (value: string | null): string[] =>
  (value ?? '')
    .split(',')
    .map((name) => name.replace(/\.$/, '').replace(/\s+/g, ' ').trim())
    .filter(Boolean)

/** GetMovieList_ByType (cs) → coming-soon films with synopsis, cast and trailer. */
export function parseComingSoon(root: Element): MovieDetail[] {
  if (!statusOf(root).ok) return []
  return children(first(root, 'MovieInfoItem'), 'MovieInfo').flatMap((item): MovieDetail[] => {
    const id = field(item, 'Film_strCode')
    const title = field(item, 'Film_strTitle') ?? field(item, 'Movie_strName')
    if (!id || !title) return []
    const opening = field(item, 'Film_dtmOpeningDate')
    const iso = parseServiceDateTime(opening)

    return [
      {
        movie: {
          id,
          title,
          language: languageFromTitle(title),
          genre: field(item, 'FilmCat_strName') ?? '',
          rating: field(item, 'Movie_strRating') ?? field(item, 'Film_strCensor') ?? '',
          runTimeMinutes: toNumber(field(item, 'Film_intDuration')),
          openingDate: iso ? iso.slice(0, 10) : null,
          posterUrl: secureUrl(field(item, 'Film_strURLforGraphicweb') ?? field(item, 'Film_strURLforGraphic')),
          trailerId: youTubeId(field(item, 'Film_strURLforTrailer') ?? field(item, 'Film_strURLforTrailerEmbedded')),
        },
        status: 'coming-soon',
        synopsis: field(item, 'Film_strDescriptionLong') ?? field(item, 'Film_strContent'),
        cast: splitPeople(field(item, 'Actors')),
        directors: splitPeople(field(item, 'Director')),
        snapshotAsOf: null,
      },
    ]
  })
}

/** GetCategory → ticket categories. A status of 0 carries the service's own explanation. */
export function parseCategories(root: Element): TicketCategory[] {
  const status = statusOf(root)
  if (!status.ok) {
    if (status.description) throw new ApiError('No ticket categories are available for this showtime. Please choose another showtime.', null, 'no_categories')
    return []
  }
  return children(first(root, 'CategoryList'), 'Category').flatMap((item) => {
    const id = field(item, 'CategoryID')
    const name = field(item, 'CategoryName')
    return id && name ? [{ id, name }] : []
  })
}
