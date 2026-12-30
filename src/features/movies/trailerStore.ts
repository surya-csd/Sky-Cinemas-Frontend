import { fetchTrailerId } from '@/api/trailer'

/**
 * State of the one trailer modal for the whole app. The buttons live inside hover cards that unmount as soon as the pointer or focus
 * leaves them, so the modal (and the id lookup) must not belong to a button.
 */
export interface TrailerState {
  status: 'closed' | 'loading' | 'playing' | 'missing'
  title: string
  id: string | null
}

let state: TrailerState = { status: 'closed', title: '', id: null }
let latest = 0
const listeners = new Set<() => void>()
const set = (next: TrailerState) => {
  state = next
  listeners.forEach((listener) => listener())
}

export interface TrailerRequest {
  title: string
  trailerId: string | null
  movieId?: string
}

export function openTrailer({ title, trailerId, movieId }: TrailerRequest) {
  const ticket = ++latest
  if (trailerId) return set({ status: 'playing', title, id: trailerId })
  if (!movieId) return set({ status: 'missing', title, id: null })
  set({ status: 'loading', title, id: null })
  void fetchTrailerId(movieId).then((id) => {
    if (ticket !== latest) return // closed or replaced meanwhile
    set(id ? { status: 'playing', title, id } : { status: 'missing', title, id: null })
  })
}

export const subscribeTrailer = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
export const trailerSnapshot = () => state

export const closeTrailer = () => {
  latest++
  set({ status: 'closed', title: '', id: null })
}

