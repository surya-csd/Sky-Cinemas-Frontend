import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { cx } from '@/components/ui/cx'
import styles from '../SeatMap.module.css'
import extra from './SeatLayout.module.css'
import { money } from '../types'
import { isLegacyAccessibleSeat } from './legacyNotes'
import { SeatItem } from './SeatItem'
import { allowsArea, type AreaFilter } from './selection'
import type { LayoutArea, LayoutRow, SeatLayout } from './types'

interface Props {
  layout: SeatLayout
  category: AreaFilter
  selected: string[]
  zoom: number
  onToggle: (key: string) => void
  /** Screen name from the booking, used only for the legacy accessible-seat label. */
  screenName?: string | null
  /** VIP sessions draw loungers and the violet section edge. */
  vip?: boolean
}

export function CinemaScreen() {
  return (
    <div className={styles.screen} aria-hidden="true">
      <span>Cinema screen • Front of the hall</span>
    </div>
  )
}

interface RowProps {
  row: LayoutRow
  area: LayoutArea
  allowed: boolean
  selected: ReadonlySet<string>
  onToggle: (key: string) => void
  screenName?: string | null
  vip: boolean
  /** Columns in the widest row of the whole hall, so every row and both areas share one grid. */
  cols: number
}

const SeatRow = memo(function SeatRow({ row, area, allowed, selected, onToggle, screenName, vip, cols }: RowProps) {
  return (
    <div className={cx(styles.row, extra.gridRow)} data-row={row.name} style={{ '--cols': cols } as CSSProperties}>
      <span className={extra.label} aria-hidden="true">
        {row.name}
      </span>
      {Array.from({ length: cols }, (_, column) => {
        const seat = row.cells[column]
        return seat ? (
          <SeatItem
            key={seat.key}
            seat={seat}
            areaLabel={area.description || 'Seat'}
            allowed={allowed}
            vip={vip}
            chosen={selected.has(seat.key)}
            accessible={isLegacyAccessibleSeat(screenName, seat.row, seat.number)}
            onToggle={onToggle}
          />
        ) : (
          <span key={`gap-${column}`} aria-hidden="true" />
        )
      })}
      <span className={extra.label} aria-hidden="true">
        {row.name}
      </span>
    </div>
  )
})

function SeatArea({ area, category, selected, onToggle, screenName, vip, cols }: { cols: number; area: LayoutArea; category: AreaFilter; selected: ReadonlySet<string>; onToggle: (key: string) => void; screenName?: string | null; vip: boolean }) {
  const allowed = allowsArea(area, category) && area.categoryCode !== ''
  const free = useMemo(() => area.rows.reduce((sum, row) => sum + row.cells.filter((seat) => seat?.state === 'available').length, 0), [area])
  return (
    <section className={cx(styles.section, !allowed && styles.blockedSection, vip && styles.vipSection)} aria-label={area.description || 'Seating area'}>
      <h3 className={styles.name}>
        {vip ? 'VIP Lounge' : area.description || 'Seating'} • {free} Available {area.price !== null && <span>{money(area.price)} / seat</span>}
      </h3>
      {!allowed && <p className={extra.areaNote}>Not part of the selected ticket category</p>}
      {area.rows.map((row) => (
        <SeatRow key={row.name} row={row} area={area} allowed={allowed} selected={selected} onToggle={onToggle} screenName={screenName} vip={vip} cols={cols} />
      ))}
    </section>
  )
}

/** Arrow keys move between seats: left/right along the row, up/down to the nearest column in the next row. */
function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
  const current = event.target as HTMLElement
  if (!current.dataset.seat) return
  const horizontal = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0
  const vertical = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0
  if (!horizontal && !vertical) return
  const enabled = (row: Element) => Array.from(row.querySelectorAll<HTMLButtonElement>('button[data-seat]:not(:disabled)'))
  const row = current.closest('[data-row]')
  if (!row) return
  let target: HTMLButtonElement | undefined
  if (horizontal) {
    const seats = enabled(row)
    target = seats[seats.indexOf(current as HTMLButtonElement) + horizontal]
  } else {
    const rows = Array.from(event.currentTarget.querySelectorAll('[data-row]'))
    const column = Number(current.dataset.col)
    for (let index = rows.indexOf(row) + vertical; index >= 0 && index < rows.length && !target; index += vertical) {
      target = enabled(rows[index] as Element).sort((a, b) => Math.abs(Number(a.dataset.col) - column) - Math.abs(Number(b.dataset.col) - column))[0]
    }
  }
  if (target) {
    event.preventDefault()
    target.focus()
  }
}

/**
 * Scale that makes the whole map fit the width it is given, never above 1. The map keeps its natural size (in rem) on wide
 * screens; on a phone it shrinks to fit instead of hiding half the hall behind a sideways scroll.
 */
function useFit(layout: SeatLayout) {
  const box = useRef<HTMLDivElement>(null)
  const plane = useRef<HTMLDivElement>(null)
  const [fit, setFit] = useState(1)
  useLayoutEffect(() => {
    const outer = box.current
    const inner = plane.current
    if (!outer || !inner) return undefined
    const measure = () => {
      const previous = inner.style.zoom
      inner.style.zoom = '1'
      const natural = inner.scrollWidth
      inner.style.zoom = previous
      const next = natural > 0 ? Math.min(1, Math.max(0.4, outer.clientWidth / natural)) : 1
      setFit((current) => (Math.abs(current - next) < 0.01 ? current : next))
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver(measure)
    observer.observe(outer)
    return () => observer.disconnect()
  }, [layout])
  return { box, plane, fit }
}

/** Areas → Rows → Seats, placed by ColumnIndex. The screen is drawn last, at the front of the hall. */
export function SeatLayoutMap({ layout, category, selected, zoom, onToggle, screenName, vip = false }: Props) {
  const chosen = useMemo(() => new Set(selected), [selected])
  // The handler can change on every render without re-rendering every seat.
  const latest = useRef(onToggle)
  useEffect(() => {
    latest.current = onToggle
  })
  const stable = useCallback((key: string) => latest.current(key), [])
  const { box, plane, fit } = useFit(layout)
  const cols = useMemo(() => Math.max(1, ...layout.areas.flatMap((area) => area.rows.map((row) => row.cells.length))), [layout])
  return (
    <div ref={box} className={cx(styles.scroll, extra.mapScroll, vip && extra.vipMap)} tabIndex={0} role="group" aria-label="Seat map. Use the arrow keys to move between seats." onKeyDown={moveFocus}>
      <div ref={plane} className={styles.plane} style={{ zoom: zoom * fit }}>
        <div className={styles.map}>
          {layout.areas.map((area) => (
            <SeatArea key={`${area.number}-${area.categoryCode}`} area={area} category={category} selected={chosen} onToggle={stable} screenName={screenName} vip={vip} cols={cols} />
          ))}
        </div>
        <CinemaScreen />
      </div>
    </div>
  )
}
