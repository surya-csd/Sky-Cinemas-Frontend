import type { SyntheticEvent } from 'react'
import posterFallback from '@/assets/poster-fallback.webp'

/**
 * The one picture shown for any movie poster that is missing, empty or fails to load.
 * To change it, replace `src/assets/poster-fallback.webp` (portrait, about 2:3); nothing else needs editing.
 */
export const fallbackPoster: string = posterFallback

/** The poster address when it is usable, otherwise the fallback. */
export const posterOrFallback = (src: string | null | undefined): string => (src && src.trim() !== '' ? src : fallbackPoster)

/** `onError` for any plain `<img>` that shows a poster: swaps in the fallback once, never loops if the fallback fails too. */
export function swapToFallbackPoster(event: SyntheticEvent<HTMLImageElement>) {
  const image = event.currentTarget
  if (image.dataset.fallback === 'true') return
  image.dataset.fallback = 'true'
  image.src = fallbackPoster
}
