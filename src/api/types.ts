// DTOs built from the live ASMX answers (see docs/LIVE_API_REQUEST_RESPONSE_REFERENCE.md).
// A field the service does not provide is null or empty; it is never filled in with a guess.
export interface SiteContent {
  name: string
  phone: string
  email: string
  address: string
  instagramUrl: string
  facebookUrl: string
  appStoreUrl: string
  googlePlayUrl: string
}

export interface HeroBanner {
  id: string
  imageUrl: string
  linkUrl: string | null
  movieId: string | null
}

export interface SideBanner {
  imageUrl: string
  linkUrl: string | null
}

export interface HomeBanners {
  hero: HeroBanner[]
  side: SideBanner[]
  popup: { imageUrl: string } | null
}

export interface Session {
  isAuthenticated: boolean
  displayName: string | null
}

export interface ProblemDetails {
  title?: string
  status?: number
  code?: string
}

export interface MovieSummary {
  id: string
  title: string
  /** Legacy rule: the text inside [brackets] in the title, otherwise "English". */
  language: string
  genre: string
  rating: string
  runTimeMinutes: number | null
  openingDate: string | null
  posterUrl: string
  trailerId: string | null
}

/** snapshotAsOf is always null: the live service never serves saved data. Kept for the existing screens. */
export interface MovieList {
  movies: MovieSummary[]
  snapshotAsOf: string | null
}

export interface MovieDetail {
  movie: MovieSummary
  status: 'now-showing' | 'coming-soon'
  /** Null when the live service does not supply a synopsis for this film (now-showing films). */
  synopsis: string | null
  cast: string[]
  directors: string[]
  snapshotAsOf: string | null
}

export interface Showtime {
  sessionId: string
  /** Local Kuwait time, `YYYY-MM-DDTHH:mm:ss`, no offset (the service sends none). */
  startsAt: string
  /** The service does not send the screen or the experience in this answer. */
  screen: string | null
  experience: string | null
  /** As reported by the service; it caps large values, so treat it as a rough indicator only. */
  seatsAvailable: number | null
}

export interface Schedule {
  dates: string[]
  date: string | null
  movies: { movie: MovieSummary; sessions: Showtime[] }[]
  snapshotAsOf: string | null
}

export interface TicketCategory {
  id: string
  name: string
}
