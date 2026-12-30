import { useState } from 'react'
import { fallbackPoster, posterOrFallback } from '@/lib/posterFallback'
import styles from './Poster.module.css'

/**
 * Poster for a movie. A missing, empty or broken address shows the shared SKY Cinemas fallback picture (`lib/posterFallback`).
 * If even the fallback cannot load, the title is shown as text, so a failed image never retries in a loop.
 */
export function Poster({ src, title }: { src: string | null | undefined; title: string }) {
  const wanted = posterOrFallback(src)
  // Remember which address failed, so a new poster address gets a fresh try.
  const [failed, setFailed] = useState<string[]>([])
  const shown = failed.includes(wanted) ? fallbackPoster : wanted
  const dead = failed.includes(shown)

  return (
    <div className={styles.frame}>
      {dead ? (
        <span className={styles.fallback} aria-hidden="true">
          {title}
        </span>
      ) : (
        <img
          src={shown}
          alt={shown === fallbackPoster ? `${title} (poster not available)` : `${title} poster`}
          loading="lazy"
          decoding="async"
          className={styles.image}
          onError={() => setFailed((list) => [...list, shown])}
        />
      )}
    </div>
  )
}
