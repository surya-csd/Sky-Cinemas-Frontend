// Builds public/top10.json: the weekly "Top 10 U.S. Movies" chart for the home and Top 10 pages.
//
//   chart  : Box Office Mojo (an IMDb company) weekend box office, the latest weekend with figures. IMDb's own chart page no longer
//            answers automated requests, which is why the old server job returns nothing.
//   details: OMDb (poster, genre, rating, runtime, plot) for each title.
//
// The OMDb key is read from the environment of whoever RUNS this script. It is never written into the app or into the JSON file,
// so it is never exposed in the browser:
//   PowerShell:  $env:OMDB_API_KEY = "your-key"; npm run top10
//   bash:        OMDB_API_KEY=your-key npm run top10
//   or put  OMDB_API_KEY=your-key  in frontend/.env.top10.local  (git-ignored)
// Run it once a week (Monday), then upload dist/top10.json (or rebuild and upload dist). `npm run top10 -- --dry` only prints the chart.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { findTrailer } from './trailer-lookup.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const dry = process.argv.includes('--dry')
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36'
const BOM = 'https://www.boxofficemojo.com'

function readKey() {
  if (process.env.OMDB_API_KEY) return process.env.OMDB_API_KEY.trim()
  const file = path.join(root, '.env.top10.local')
  if (!fs.existsSync(file)) return ''
  return /^\s*OMDB_API_KEY\s*=\s*(\S+)/m.exec(fs.readFileSync(file, 'utf8'))?.[1] ?? ''
}

const strip = (html) => html.replace(/<[^>]+>/g, '|').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/\|+/g, '|').replace(/\s+/g, ' ').trim()
const get = async (url) => {
  const response = await fetch(url, { headers: { 'user-agent': UA, 'accept-language': 'en-US,en;q=0.9' } })
  if (!response.ok) throw new Error(`${url} answered ${response.status}`)
  return response.text()
}

/** Rows of one weekend page: rank, title, weekend gross, total gross, weeks. */
function parseWeekend(html) {
  const movies = []
  for (const row of html.split('<tr').slice(2)) {
    const cells = strip(row.slice(row.indexOf('>') + 1)).split('|').map((cell) => cell.trim()).filter(Boolean)
    const rank = Number.parseInt(cells[0] ?? '', 10)
    if (!rank) continue
    // Cells: rank, last week (or "-"), release, gross, change, theaters, change, average, total gross, weeks, distributor
    const at = /^[\d-]/.test(cells[1] ?? '') ? 2 : 1
    const title = cells[at]
    const gross = cells.find((cell) => cell.startsWith('$')) ?? ''
    const money = cells.filter((cell) => cell.startsWith('$'))
    if (title) movies.push({ rank, title, gross, total: money.at(-1) ?? '', weeks: Number.parseInt(cells.at(-3) ?? '', 10) || 0 })
  }
  return movies
}

async function latestChart() {
  const index = await get(`${BOM}/weekend/`)
  const weeks = [...index.matchAll(/href="(\/weekend\/\d{4}W\d{2}\/)[^"]*"[^>]*>([^<]+)</g)].map((m) => ({ url: m[1], label: m[2].trim() }))
  for (const week of weeks.filter((w, i) => weeks.findIndex((x) => x.url === w.url) === i).slice(0, 4)) {
    const movies = parseWeekend(await get(`${BOM}${week.url}`)).filter((movie) => movie.gross && movie.gross !== '-')
    if (movies.length >= 10) return { week: week.label, movies: movies.slice(0, 10) }
  }
  throw new Error('No weekend chart with figures was found on Box Office Mojo.')
}

async function omdb(key, title, year) {
  const query = new URLSearchParams({ apikey: key, t: title, type: 'movie', plot: 'short' })
  if (year) query.set('y', String(year))
  const body = await (await fetch(`https://www.omdbapi.com/?${query}`)).json()
  return body.Response === 'True' ? body : null
}

const key = readKey()
const chart = await latestChart()
console.log(`Weekend ${chart.week}`)
for (const movie of chart.movies) console.log(`${String(movie.rank).padStart(2)}. ${movie.title}  ${movie.gross}`)
if (dry) process.exit(0)
if (!key) {
  console.error('\nOMDB_API_KEY is not set. See the notes at the top of scripts/build-top10.mjs.')
  process.exit(1)
}

const year = new Date().getFullYear()
const movies = []
for (const item of chart.movies) {
  const found = (await omdb(key, item.title, year)) ?? (await omdb(key, item.title, year - 1)) ?? (await omdb(key, item.title))
  if (!found) console.warn(`No OMDb match for "${item.title}"; it is listed without a poster.`)
  const poster = found?.Poster && found.Poster !== 'N/A' ? found.Poster : ''
  const trailer = dry ? null : await findTrailer(item.title, found?.Year ?? '').catch(() => null)
  movies.push({
    trailerId: trailer?.id ?? '',
    rank: item.rank,
    title: item.title,
    year: found?.Year ?? '',
    genre: found?.Genre && found.Genre !== 'N/A' ? found.Genre.split(',')[0].trim() : '',
    rated: found?.Rated && found.Rated !== 'N/A' ? found.Rated : '',
    runtime: found?.Runtime && found.Runtime !== 'N/A' ? found.Runtime : '',
    plot: found?.Plot && found.Plot !== 'N/A' ? found.Plot : '',
    imdbRating: found?.imdbRating && found.imdbRating !== 'N/A' ? found.imdbRating : '',
    imdbId: found?.imdbID ?? '',
    posterUrl: poster,
    gross: item.gross,
    totalGross: item.total,
    weeks: item.weeks,
  })
}

const out = { week: chart.week, updatedAt: new Date().toISOString(), source: 'Box Office Mojo weekend chart, details from OMDb', movies }
fs.mkdirSync(path.join(root, 'public'), { recursive: true })
fs.writeFileSync(path.join(root, 'public', 'top10.json'), `${JSON.stringify(out, null, 2)}\n`)
console.log(`\nWrote public/top10.json (${movies.length} films). Rebuild and upload dist, or upload dist/top10.json.`)
