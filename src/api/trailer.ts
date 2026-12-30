import { env } from '@/config/env'

const TRAILER_PATTERN = /youtube(?:-nocookie)?\.com\/(?:v|embed)\/([\w-]{11})/

/** The first YouTube id the legacy movie page embeds, or null. Pure, so it is easy to test. */
export const trailerIdFromHtml = (html: string): string | null => TRAILER_PATTERN.exec(html)?.[1] ?? null

/**
 * The ASMX service sends no trailer for films that are already showing, but the existing website's movie page embeds it from its
 * own database. This reads that public page (a plain GET, nothing is changed) and takes the id. Null when it cannot be read.
 */
export async function fetchTrailerId(movieId: string, signal?: AbortSignal, fetcher: typeof fetch = fetch): Promise<string | null> {
  if (!/^\d{1,12}$/.test(movieId)) return null
  try {
    const response = await fetcher(`${env.mvcBaseUrl}/movie-information/movie/${movieId}/nowshowing`, { signal, credentials: 'omit' })
    return response.ok ? trailerIdFromHtml(await response.text()) : null
  } catch {
    return null
  }
}
