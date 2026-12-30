import { env } from '@/config/env'
import type { HeroBanner, HomeBanners, SideBanner } from './types'

/**
 * The old website draws its hero banners from SQL (`Home_GetMainBanners`). The list cannot be read from a browser directly (no CORS and
 * no JSON endpoint), but the home page that the same site serves lists every ACTIVE banner with its image and the film it opens, so that
 * page is read. A banner is only ever tied to a film the server itself linked it to: no position-based guessing, which showed the wrong
 * title on a banner. Without a readable home page the hero falls back to the current films' posters.
 */
const clean = (value: string | null | undefined) => (value ?? '').trim()

/** The site writes some image addresses with a doubled slash ("https://host//images/..."). */
const image = (src: string) => {
  const value = clean(src)
  if (value === '') return ''
  const absolute = /^https?:\/\//i.test(value) ? value : `${env.siteOrigin}/${value.replace(/^\/+/, '')}`
  return absolute.replace(/([^:]\/)\/+/g, '$1')
}

const movieIdOf = (link: string) => /\/movie-information\/(?:date-time-quantity\/)?[^/?]+\/(\d+)/.exec(link)?.[1] ?? null

export function parseHomeBanners(html: string): HomeBanners {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const hero: HeroBanner[] = []
  doc.querySelectorAll('.sky-sliders ul.slides > li').forEach((item, index) => {
    const src = image(item.querySelector('img')?.getAttribute('src') ?? '')
    if (!src) return
    const onclick = clean(item.querySelector('.overlay')?.getAttribute('onclick'))
    const link = /location\.href\s*=\s*'([^']+)'/.exec(onclick)?.[1] ?? clean(item.querySelector('a.btn-booknow, a.btn-more')?.getAttribute('href'))
    const movieId = movieIdOf(link)
    hero.push({ id: `main-${index + 1}`, imageUrl: src, linkUrl: movieId ? null : link || null, movieId })
  })
  const side: SideBanner[] = []
  doc.querySelectorAll('ul.add-banner img').forEach((img) => {
    const src = image(img.getAttribute('src') ?? '')
    if (src) side.push({ imageUrl: src, linkUrl: clean(img.closest('a')?.getAttribute('href')) || null })
  })
  return { hero, side, popup: null }
}

export async function loadHomeBanners(options: { signal?: AbortSignal; fetcher?: typeof fetch } = {}): Promise<HomeBanners> {
  try {
    const response = await (options.fetcher ?? fetch)(`${env.mvcBaseUrl}${import.meta.env.DEV ? '/__home' : '/'}`, { credentials: 'omit', signal: options.signal })
    if (response.ok) return parseHomeBanners(await response.text())
  } catch (error) {
    if (options.signal?.aborted) throw error
  }
  return { hero: [], side: [], popup: null }
}
