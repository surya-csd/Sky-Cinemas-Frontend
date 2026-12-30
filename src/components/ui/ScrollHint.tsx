import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useCallback, useEffect, useState, type RefObject } from 'react'
import { cx } from './cx'
import styles from './ScrollHint.module.css'

interface Reach {
  overflow: boolean
  atStart: boolean
  atEnd: boolean
}

/** Watches a horizontally scrollable element: does it overflow, and is it at its start or end. */
function useReach(target: RefObject<HTMLElement | null>): Reach {
  const [reach, setReach] = useState<Reach>({ overflow: false, atStart: true, atEnd: true })
  const measure = useCallback(() => {
    const el = target.current
    if (!el) return
    const overflow = el.scrollWidth - el.clientWidth > 2
    const left = Math.abs(el.scrollLeft)
    setReach((old) => {
      const next = { overflow, atStart: left <= 2, atEnd: left >= el.scrollWidth - el.clientWidth - 2 }
      return old.overflow === next.overflow && old.atStart === next.atStart && old.atEnd === next.atEnd ? old : next
    })
  }, [target])

  useEffect(() => {
    const el = target.current
    if (!el) return
    const frame = requestAnimationFrame(measure)
    el.addEventListener('scroll', measure, { passive: true })
    const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure)
    resize?.observe(el)
    // Items added or removed later (a new date list, a loaded snack list) change whether the row overflows.
    const mutation = typeof MutationObserver === 'undefined' ? null : new MutationObserver(measure)
    mutation?.observe(el, { childList: true, subtree: true })
    return () => {
      cancelAnimationFrame(frame)
      el.removeEventListener('scroll', measure)
      resize?.disconnect()
      mutation?.disconnect()
    }
  }, [target, measure])
  return reach
}

/**
 * A small, non-interactive cue shown ABOVE a sideways-scrolling row (the scrollbars are hidden everywhere). It only tells the visitor
 * the row moves; it is not a button and does not scroll anything. The arrow for a direction fades when there is nothing more that way.
 * Nothing is drawn when the content fits.
 */
export function ScrollHint({ target, className }: { target: RefObject<HTMLElement | null>; className?: string }) {
  const { overflow, atStart, atEnd } = useReach(target)
  if (!overflow) return null
  return (
    <p className={cx(styles.hint, className)} aria-hidden="true">
      <ChevronLeft size={16} className={cx(styles.arrow, atStart && styles.off)} />
      <span>Swipe</span>
      <ChevronRight size={16} className={cx(styles.arrow, atEnd && styles.off)} />
    </p>
  )
}
