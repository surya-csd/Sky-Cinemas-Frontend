import { useEffect, useRef, useState, type FocusEvent } from 'react'

/** Opens after the pointer rests for a moment, so cards do not flicker while scrolling past them. */
export function useHoverIntent(delay = 140) {
  const [active, setActive] = useState(false)
  const timer = useRef<number>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  return {
    active,
    handlers: {
      onMouseEnter: () => {
        window.clearTimeout(timer.current)
        timer.current = window.setTimeout(() => setActive(true), delay)
      },
      onMouseLeave: () => {
        window.clearTimeout(timer.current)
        setActive(false)
      },
      onFocus: () => setActive(true),
      onBlur: (event: FocusEvent<HTMLElement>) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setActive(false)
      },
    },
  }
}
