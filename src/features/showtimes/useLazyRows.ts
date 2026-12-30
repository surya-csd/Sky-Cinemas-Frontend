import { useEffect, useRef, useState } from 'react'

/**
 * Renders a long list in steps: the first `initial` rows now, `step` more each time the sentinel scrolls near the viewport. Rows that are
 * not shown yet cost nothing (no poster, no detail request). Without IntersectionObserver everything is shown at once.
 */
export function useLazyRows(total: number, initial = 4, step = 3) {
  const [count, setCount] = useState(initial)
  const sentinel = useRef<HTMLDivElement | null>(null)
  const supported = typeof IntersectionObserver !== 'undefined'
  useEffect(() => {
    const node = sentinel.current
    if (!node || !supported || count >= total) return
    const observer = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && setCount((n) => n + step), { rootMargin: '600px 0px' })
    observer.observe(node)
    return () => observer.disconnect()
  }, [count, total, step, supported])
  return { visible: supported ? Math.min(count, total) : total, sentinel, done: !supported || count >= total }
}
