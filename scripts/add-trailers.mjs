// Adds a YouTube trailer id to every film of public/top10.json that has none (the weekly build does this itself; use this for an existing file).
//   npm run top10:trailers
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { findTrailer } from './trailer-lookup.mjs'

const file = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'public', 'top10.json')
const data = JSON.parse(fs.readFileSync(file, 'utf8'))
for (const movie of data.movies) {
  if (movie.trailerId) continue
  const found = await findTrailer(movie.title, movie.year).catch(() => null)
  console.log(`${String(movie.rank).padStart(2)}. ${movie.title} -> ${found ? `${found.id}  (${found.title})` : 'no trailer found'}`)
  if (found) movie.trailerId = found.id
}
fs.writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`)
