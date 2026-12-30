import { useEffect, useState } from 'react'

/**
 * True only once `active` has been true for `ms` milliseconds. Loaders use it so a request that finishes almost at once
 * never flashes a spinner or skeleton for a split second.
 */
export function useDelayed(active: boolean, ms = 150): boolean {
  const [elapsed, setElapsed] = useState(false)
  useEffect(() => {
    if (!active) return undefined
    const timer = setTimeout(() => setElapsed(true), ms)
    return () => {
      clearTimeout(timer)
      setElapsed(false)
    }
  }, [active, ms])
  return active && elapsed
}
