import type { MovieSummary } from '@/api/types'
import { formatRunTime } from '@/lib/format'

export const movieFacts = (movie: MovieSummary) =>
  [movie.language, movie.genre, formatRunTime(movie.runTimeMinutes)].filter(Boolean).join(' · ')
