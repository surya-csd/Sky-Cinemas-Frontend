import { env } from '@/config/env'

export interface LegacyMovieInfo {
  synopsis: string | null
  directors: string[]
  cast: string[]
}

const clean = (value: string) => value.replace(/\s+/g, ' ').trim()
/** "Anthony  Russo." or "Robert Downey Jr.,  Pedro Pascal." → names, with the sentence full stop dropped. */
const names = (value: string) =>
  clean(value)
    .replace(/\.$/, '')
    .split(',')
    .map((name) => clean(name))
    .filter(Boolean)

/**
 * The Director, Stars and Synopsis the existing website prints on a film's page (`.movie-show-footer` paragraphs, each led by a
 * `<span>Label :</span>`). The ASMX service sends none of these for films that are already showing. Pure, so it can be tested.
 */
export function parseMovieInfo(html: string): LegacyMovieInfo {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const found: Record<string, string> = {}
  doc.querySelectorAll('.movie-show-footer').forEach((paragraph) => {
    const label = clean(paragraph.querySelector('span')?.textContent ?? '').replace(/\s*:$/, '').toLowerCase()
    if (!label) return
    const clone = paragraph.cloneNode(true) as HTMLElement
    clone.querySelector('span')?.remove()
    found[label] = clean(clone.textContent ?? '')
  })
  return {
    synopsis: found['synopsis'] || null,
    directors: found['director'] ? names(found['director']) : [],
    cast: found['stars'] ? names(found['stars']) : [],
  }
}

/** A plain GET of the public film page (nothing is changed). Empty details when it cannot be read, so the film still shows. */
export async function fetchMovieInfo(movieId: string, signal?: AbortSignal, fetcher: typeof fetch = fetch): Promise<LegacyMovieInfo> {
  const none: LegacyMovieInfo = { synopsis: null, directors: [], cast: [] }
  if (!/^\d{1,12}$/.test(movieId)) return none
  try {
    const response = await fetcher(`${env.mvcBaseUrl}/movie-information/movie/${movieId}/nowshowing`, { signal, credentials: 'omit' })
    return response.ok ? parseMovieInfo(await response.text()) : none
  } catch {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')
    return none
  }
}
