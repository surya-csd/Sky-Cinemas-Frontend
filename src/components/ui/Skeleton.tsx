import type { CSSProperties } from 'react'
import { cx } from './cx'
import styles from './Skeleton.module.css'

/**
 * Loading placeholders that have the shape of the content they stand in for. They are decoration only (hidden from screen readers,
 * never focusable or clickable); the region that holds them announces "Loading" once. One CSS animation, a soft blue-violet light beam
 * sweeping across, drives all of them. It runs on the compositor (transform only) and stops under `prefers-reduced-motion`.
 */
interface BoxProps {
  width?: string
  height?: string
  /** CSS aspect-ratio, e.g. "2 / 3". Used instead of a height. */
  ratio?: string
  radius?: string
  className?: string
}

export function Skeleton({ width = '100%', height = '8rem', ratio, radius, className }: BoxProps) {
  const style: CSSProperties = { width, borderRadius: radius, ...(ratio ? { aspectRatio: ratio } : { height }) }
  return <div className={cx(styles.skeleton, className)} style={style} aria-hidden="true" />
}

/** Lines of text. The last line is shorter, as a paragraph's usually is. */
export function SkeletonText({ lines = 3, lastWidth = '60%', size = '0.9rem' }: { lines?: number; lastWidth?: string; size?: string }) {
  return (
    <div className={styles.text} aria-hidden="true">
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} height={size} width={i === lines - 1 && lines > 1 ? lastWidth : '100%'} radius="var(--radius-pill)" />
      ))}
    </div>
  )
}

/** A poster: portrait, with the poster frame's own radius. */
export function SkeletonImage({ ratio = '2 / 3', width }: { ratio?: string; width?: string }) {
  return <Skeleton ratio={ratio} width={width} radius="var(--radius-card)" />
}

export function SkeletonButton({ width = '9rem', pill = false }: { width?: string; pill?: boolean }) {
  return <Skeleton width={width} height="var(--control-height)" radius={pill ? 'var(--radius-pill)' : 'var(--radius-md)'} />
}

/** A movie card: the poster frame with the title, details and the two buttons laid over its foot, as the real card has them. */
export function SkeletonCard() {
  return (
    <div className={styles.card} aria-hidden="true">
      <div className={styles.cardBody}>
        <Skeleton height="1.1rem" width="80%" radius="var(--radius-pill)" />
        <Skeleton height="0.8rem" width="55%" radius="var(--radius-pill)" />
        <Skeleton height="2.25rem" radius="var(--radius-md)" />
        <Skeleton height="2.25rem" radius="var(--radius-md)" />
      </div>
    </div>
  )
}

/** The home hero: same height as the banner, with a title, a line of facts, a short paragraph and the two buttons. */
export function SkeletonBanner() {
  return (
    <div className={styles.banner} role="status" aria-busy="true" aria-label="Loading">
      <div className={styles.bannerCopy} aria-hidden="true">
        <Skeleton height="1.5rem" width="9rem" radius="var(--radius-pill)" />
        <Skeleton height="3.2rem" width="min(24rem, 90%)" radius="var(--radius-md)" />
        <Skeleton height="1rem" width="min(16rem, 70%)" radius="var(--radius-pill)" />
        <SkeletonText lines={2} />
        <div className={styles.row}>
          <SkeletonButton width="9rem" />
          <SkeletonButton width="10rem" />
        </div>
      </div>
    </div>
  )
}

/**
 * The seat map: a curved screen bar and rows of seats. Plain boxes, so nothing here can be clicked or mistaken for a free seat.
 */
export function SkeletonSeatMap({ rows = 8, cols = 12 }: { rows?: number; cols?: number }) {
  return (
    <div className={styles.seatMap} role="status" aria-busy="true" aria-label="Loading seat map">
      <div className={styles.seatGrid} style={{ ['--cols' as string]: cols }} aria-hidden="true">
        {Array.from({ length: rows * cols }, (_, i) => (
          <span key={i} className={styles.seat} style={{ animationDelay: `${((i % cols) + Math.floor(i / cols)) * 40}ms` }} />
        ))}
      </div>
      <Skeleton height="0.6rem" width="70%" radius="var(--radius-pill)" className={styles.screen} />
    </div>
  )
}

/** The booking summary ticket: film block, seat lines and the total. */
export function SkeletonSummary() {
  return (
    <div className={styles.summary} role="status" aria-busy="true" aria-label="Loading booking summary">
      <div className={styles.summaryFilm} aria-hidden="true">
        <Skeleton width="4.5rem" ratio="2 / 3" radius="var(--radius-md)" />
        <div className={styles.summaryText}>
          <Skeleton height="1.1rem" width="80%" radius="var(--radius-pill)" />
          <Skeleton height="0.8rem" width="60%" radius="var(--radius-pill)" />
          <Skeleton height="0.8rem" width="45%" radius="var(--radius-pill)" />
        </div>
      </div>
      <div className={styles.summaryText} aria-hidden="true">
        <Skeleton height="0.9rem" width="50%" radius="var(--radius-pill)" />
        <Skeleton height="2.2rem" width="70%" radius="var(--radius-md)" />
        <Skeleton height="0.9rem" radius="var(--radius-pill)" />
        <Skeleton height="1.6rem" width="55%" radius="var(--radius-pill)" />
      </div>
      <SkeletonButton width="100%" />
    </div>
  )
}

/** Payment methods as cards, the amount and the pay button. */
export function SkeletonPayment({ methods = 2 }: { methods?: number }) {
  return (
    <div className={styles.payment} role="status" aria-busy="true" aria-label="Loading payment options">
      <div aria-hidden="true">
        <Skeleton height="0.9rem" width="8rem" radius="var(--radius-pill)" />
        <div className={styles.methods}>
          {Array.from({ length: methods }, (_, i) => (
            <Skeleton key={i} height="4.5rem" radius="var(--radius-lg)" />
          ))}
        </div>
        <Skeleton height="2.2rem" width="55%" radius="var(--radius-md)" />
        <div className={styles.spaced}>
          <SkeletonButton width="100%" />
        </div>
      </div>
    </div>
  )
}

/** A list row: avatar-sized block and two lines. Used for booking history and similar lists. */
export function SkeletonRow() {
  return (
    <div className={styles.rowItem} aria-hidden="true">
      <Skeleton width="3.5rem" ratio="2 / 3" radius="var(--radius-md)" />
      <div className={styles.summaryText}>
        <Skeleton height="1rem" width="60%" radius="var(--radius-pill)" />
        <Skeleton height="0.8rem" width="40%" radius="var(--radius-pill)" />
        <Skeleton height="0.8rem" width="30%" radius="var(--radius-pill)" />
      </div>
    </div>
  )
}

/** A film card on the showtimes page, in the real card's layout: poster, title with the trailer button, badges, facts, synopsis and the time chips. */
export function SkeletonShowtimeRow() {
  return (
    <div className={styles.showRow} aria-hidden="true">
      <div className={styles.showPoster}>
        <SkeletonImage />
      </div>
      <div className={styles.showBody}>
        <div className={styles.showHead}>
          <Skeleton height="1.6rem" width="min(18rem, 60%)" radius="var(--radius-pill)" />
          <SkeletonButton width="9.5rem" />
        </div>
        <div className={styles.showTags}>
          <Skeleton height="1.4rem" width="5rem" radius="var(--radius-pill)" />
          <Skeleton height="1.4rem" width="6.5rem" radius="var(--radius-pill)" />
        </div>
        <Skeleton height="0.9rem" width="min(16rem, 70%)" radius="var(--radius-pill)" />
        <SkeletonText lines={3} size="0.8rem" lastWidth="45%" />
        <div className={styles.chipRow}>
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} width="5.5rem" height="3rem" radius="var(--radius-md)" />
          ))}
        </div>
      </div>
    </div>
  )
}
