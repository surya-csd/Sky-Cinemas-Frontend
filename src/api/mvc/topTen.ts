import { env } from '@/config/env'
import type { ChartInfo, RankedMovie, TopTen } from '@/features/movies/TopTenView'

/**
 * The weekly "Top 10 U.S. Movies" of the existing site (Views/Toptenmovies/Index.cshtml). The server fills it from its own weekly sync
 * (IMDb chart plus OMDb details, using the OMDb key kept in the server's web.config), so the OMDb key is never needed, or exposed, in the
 * browser. This module only reads the page. When the server has no rows it prints "No Data Found" and this returns null.
 */
const clean = (value: string | null | undefined) => (value ?? '').replace(/\s+/g, ' ').trim()

const absolute = (src: string) => (/^(https?:)?\/\//i.test(src) || src === '' ? src : `${env.mvcBaseUrl}/${src.replace(/^~?\/?/, '')}`)

export function parseTopTenHtml(html: string): TopTen | null {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const movies: RankedMovie[] = []
  doc.querySelectorAll('.ustop10-movies-list').forEach((item, index) => {
    const heading = item.querySelector('h2')
    if (!heading) return
    const rank = Number.parseInt(clean(heading.querySelector('.nos')?.textContent), 10) || index + 1
    const language = clean(heading.querySelector('.lang')?.textContent)
    const title = clean(
      Array.from(heading.childNodes)
        .filter((node) => node.nodeType === Node.TEXT_NODE)
        .map((node) => node.textContent)
        .join(' '),
    )
    if (!title) return
    const facts = clean(item.querySelector('.ustop10-movies-list-desc p strong')?.textContent)
    const genre = clean(facts.split('|').slice(1).join('|')).split(',')[0]?.trim() ?? ''
    movies.push({
      rank,
      title: language ? `${title} ${language}` : title,
      genre: genre || 'Movie',
      posterUrl: absolute(clean(item.querySelector('img')?.getAttribute('src'))),
      gross: '',
      playing: false,
    })
  })
  if (movies.length === 0) return null
  movies.sort((a, b) => a.rank - b.rank)
  return { week: 'This week', updated: '', total: '', movies: movies.slice(0, 10) }
}

export async function loadTopTen(options: { signal?: AbortSignal; fetcher?: typeof fetch } = {}): Promise<TopTen | null> {
  try {
    const response = await (options.fetcher ?? fetch)(`${env.mvcBaseUrl}/toptenmovies`, { credentials: 'include', signal: options.signal })
    return response.ok ? parseTopTenHtml(await response.text()) : null
  } catch (error) {
    if (options.signal?.aborted) throw error
    return null
  }
}

/** One film of public/top10.json, written by scripts/build-top10.mjs (Box Office Mojo chart, details from OMDb). */
interface ChartFile {
  week?: string
  updatedAt?: string
  movies?: { trailerId?: string; year?: string; rated?: string; runtime?: string; plot?: string; imdbRating?: string; rank?: number; title?: string; genre?: string; posterUrl?: string; gross?: string; totalGross?: string }[]
}

/** What the chart file knows about a film (from OMDb), shown in the Top 10 details dialog for films that are not in the SKY listings. */
const chartInfo = (movie: { year?: string; rated?: string; runtime?: string; plot?: string; imdbRating?: string }): ChartInfo | undefined => {
  const text = (value: string | undefined) => (value && value !== 'N/A' ? value.trim() : undefined)
  const info = { year: text(movie.year), rated: text(movie.rated), runtime: text(movie.runtime), plot: text(movie.plot), imdbRating: text(movie.imdbRating) }
  return Object.values(info).some(Boolean) ? info : undefined
}

export function parseChartFile(file: unknown): TopTen | null {
  const data = file as ChartFile | null
  if (!data || !Array.isArray(data.movies)) return null
  const movies: RankedMovie[] = data.movies
    .filter((movie) => movie.title && Number.isFinite(movie.rank))
    .map((movie) => ({
      rank: Number(movie.rank),
      title: String(movie.title),
      genre: movie.genre || 'Movie',
      posterUrl: movie.posterUrl ?? '',
      gross: movie.gross ?? '',
      playing: false,
      info: chartInfo(movie),
      trailerId: /^[\w-]{11}$/.test(movie.trailerId ?? '') ? movie.trailerId : null,
    }))
    .sort((a, b) => a.rank - b.rank)
    .slice(0, 10)
  if (movies.length === 0) return null
  const updated = data.updatedAt ? new Date(data.updatedAt) : null
  return {
    week: data.week ? `Weekend ${data.week}` : 'This week',
    updated: updated && !Number.isNaN(updated.getTime()) ? updated.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '',
    total: '',
    movies,
  }
}

/** The weekly chart file shipped next to the app (/test/top10.json). Null when it has not been built yet. */
export async function loadChartFile(options: { signal?: AbortSignal; fetcher?: typeof fetch } = {}): Promise<TopTen | null> {
  try {
    const response = await (options.fetcher ?? fetch)(`${import.meta.env.BASE_URL}top10.json`, { cache: 'no-cache', signal: options.signal })
    if (!response.ok || !(response.headers.get('content-type') ?? '').includes('json')) return null
    return parseChartFile(await response.json())
  } catch (error) {
    if (options.signal?.aborted) throw error
    return null
  }
}
