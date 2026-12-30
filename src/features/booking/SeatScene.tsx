import { useQuery } from '@tanstack/react-query'
import { Armchair, Clapperboard, LayoutGrid, Maximize2, Minimize2, Minus, Plus, RotateCcw, Square, X } from 'lucide-react'
import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { movieQuery } from '@/api/queries'
import { fetchTrailerId } from '@/api/trailer'
import { cx } from '@/components/ui/cx'
import { Button, Spinner } from '@/components/ui'
import './SeatTip.css'
import styles from './SeatScene.module.css'
import { layoutSeats } from './three/layout'
import { toPlanSeats, type PlanSeat, type SeatCategory } from './seatModel'
import type { SeatPlan } from './types'

const Auditorium3D = lazy(() => import('./three/Auditorium3D'))

interface Props {
  /** The old section/row plan. Give either this or `hall`. */
  plan?: SeatPlan
  /** Seats already built from a parsed seat layout. */
  hall?: PlanSeat[]
  vip: boolean
  category: SeatCategory
  selected: string[]
  maxSeats: number
  movieId?: string
  onToggle: (seat: string) => void
  /** Why the last pick was refused (for example every ticket already has a seat); shown on the 3D picture itself. */
  notice?: string | null
  /** Called when WebGL is missing or fails, so the caller can fall back to the flat map. */
  onFail: () => void
}

type Laid = { id: string; status: string; rowIndex: number; x: number }

/** A seat near the middle of the hall, about two thirds back: the classic best view of the screen. */
function bestSeat(seats: Laid[]) {
  const pool = seats.some((seat) => seat.status === 'available') ? seats.filter((seat) => seat.status === 'available') : seats
  const rows = Math.max(...seats.map((seat) => seat.rowIndex), 0)
  const target = Math.round(rows * 0.62)
  return pool.reduce<Laid | undefined>((best, seat) => {
    if (!best) return seat
    const score = (item: Laid) => Math.abs(item.rowIndex - target) * 3 + Math.abs(item.x)
    return score(seat) < score(best) ? seat : best
  }, undefined)
}

/** The 3D auditorium, built only from the seat plan the API returned. It opens in the hall view; choosing a seat unlocks the view from it. */
export function SeatScene({ plan, hall, vip, category, selected, maxSeats, movieId = '', onToggle, notice = null, onFail }: Props) {
  const [mode, setMode] = useState<'overview' | 'seat'>('overview')
  const [anchor, setAnchor] = useState<string | null>(null)
  const [reset, setReset] = useState(0)
  const [zoom, setZoom] = useState<{ dir: number; id: number } | null>(null)
  const [maximised, setMaximised] = useState(false)
  const [trailerOpen, setTrailerOpen] = useState(false)
  const reduced = useMemo(() => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false, [])
  const movie = useQuery({ ...movieQuery(movieId), enabled: Boolean(movieId), retry: false })
  const known = movie.data?.movie.trailerId ?? null
  // The service sends no trailer for films already showing; the id is read from the film page so the screen can play it.
  const looked = useQuery({ queryKey: ['trailer-id', movieId], queryFn: ({ signal }) => fetchTrailerId(movieId, signal), enabled: Boolean(movieId) && !known, staleTime: Infinity, retry: false })
  const trailerId = known ?? looked.data ?? null

  const { seats, rowsMeta } = useMemo(() => layoutSeats(hall ?? (plan ? toPlanSeats(plan, vip, category) : [])), [plan, hall, vip, category])
  const viewSeat = useMemo(
    () => seats.find((seat: { id: string }) => seat.id === anchor) ?? bestSeat(seats),
    [seats, anchor],
  )

  useEffect(() => {
    if (!maximised) return undefined
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setMaximised(false)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previous
      window.removeEventListener('keydown', onKey)
    }
  }, [maximised])

  const screenView = (seat?: string) => {
    setAnchor(seat ?? selected.at(-1) ?? null)
    setMode('seat')
    setReset((value) => value + 1)
  }

  return (
    <div className={cx(styles.wrap, maximised && styles.maximised)}>
      <div className={styles.canvas}>
        <Suspense fallback={<Spinner />}>
          <Auditorium3D
            seats={seats}
            rowsMeta={rowsMeta}
            selectedIds={selected}
            onToggleSeat={(id: string) => {
              const seat = seats.find((item: { id: string; status: string }) => item.id === id)
              if (seat?.status === 'available') onToggle(id)
            }}
            cameraMode={mode}
            viewSeat={viewSeat}
            resetNonce={reset}
            zoomCmd={zoom}
            active
            reducedMotion={reduced}
            maxSeats={maxSeats}
            trailerId={trailerId}
            trailerPlaying={trailerOpen}
            onPlayTrailer={() => setTrailerOpen(true)}
            onError={onFail}
          />
        </Suspense>
        {/* Always in reach on the picture: switch between the whole hall (to tap seats) and the view from the chosen seat. */}
        {selected.length > 0 && (
          <button type="button" className={styles.switch} onClick={() => (mode === 'seat' ? setMode('overview') : screenView())}>
            {mode === 'seat' ? <LayoutGrid size={18} aria-hidden="true" /> : <Armchair size={18} aria-hidden="true" />}
            {mode === 'seat' ? 'Change seat · Hall view' : 'View from my seat'}
          </button>
        )}
        {notice && (
          <p className={styles.notice} role="status">
            {notice}
          </p>
        )}
        <button type="button" className={styles.maximise} aria-label={maximised ? 'Exit full screen' : 'Maximise the 3D view'} onClick={() => setMaximised((value) => !value)}>
          {maximised ? <Minimize2 size={18} aria-hidden="true" /> : <Maximize2 size={18} aria-hidden="true" />}
        </button>
      </div>
      <div className={styles.modes} role="group" aria-label="3D camera view">
        <button type="button" aria-pressed={mode === 'overview'} onClick={() => setMode('overview')}>
          <LayoutGrid size={18} aria-hidden="true" />
          <span>Hall view</span>
          <small>Tap seats to choose or change</small>
        </button>
        <button
          type="button"
          aria-pressed={mode === 'seat'}
          disabled={selected.length === 0}
          className={cx(selected.length > 0 && mode === 'overview' && styles.invite)}
          onClick={() => screenView()}
        >
          <Armchair size={18} aria-hidden="true" />
          <span>My seat view</span>
          <small>{selected.length === 0 ? 'Choose a seat first' : 'See the screen from your seat'}</small>
        </button>
      </div>
      <div className={styles.controls} role="group" aria-label="3D view controls">
        {trailerId && (
          <Button variant="secondary" aria-pressed={trailerOpen} onClick={() => setTrailerOpen((value) => !value)}>
            {trailerOpen ? <Square size={14} aria-hidden="true" /> : <Clapperboard size={14} aria-hidden="true" />} {trailerOpen ? 'Stop trailer' : 'Play trailer'}
          </Button>
        )}
        <span className={styles.spacer} />
        <Button variant="ghost" aria-label="Zoom in" onClick={() => setZoom({ dir: 1, id: Date.now() })}>
          <Plus size={14} />
        </Button>
        <Button variant="ghost" aria-label="Zoom out" onClick={() => setZoom({ dir: -1, id: Date.now() })}>
          <Minus size={14} />
        </Button>
        <Button variant="ghost" aria-label="Reset view" onClick={() => setReset((value) => value + 1)}>
          <RotateCcw size={14} />
        </Button>
      </div>
      {selected.length > 0 && (
        <div className={styles.picker} role="group" aria-label="Your seats">
          <span>Your seats</span>
          {selected.map((id) => (
            <span key={id} className={cx(styles.pick, mode === 'seat' && viewSeat?.id === id && styles.picked)}>
              <button type="button" className={styles.pickView} aria-label={`View the screen from seat ${id}`} aria-pressed={mode === 'seat' && viewSeat?.id === id} onClick={() => screenView(id)}>
                <Armchair size={14} aria-hidden="true" /> {id}
              </button>
              <button type="button" className={styles.pickRemove} aria-label={`Remove seat ${id}`} onClick={() => onToggle(id)}>
                <X size={14} aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      )}
      <p className={styles.hint}>
        {selected.length === 0
          ? 'Tap a seat to choose it. Pinch or Ctrl + scroll to zoom.'
          : mode === 'overview'
            ? 'Tap a seat to choose it. To change seat, tap your chosen seat (or its ✕ below) to remove it, then tap another.'
            : 'Drag to look around. Tap “Change seat” to go back to the hall and pick another seat.'}
      </p>
    </div>
  )
}
