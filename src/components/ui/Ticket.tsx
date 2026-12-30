import { useLayoutEffect, useRef, type HTMLAttributes } from 'react'
import { cx } from './cx'
import styles from './Ticket.module.css'

const CORNER_R = 9
const TEAR_R = 12

function hole(radius: number, x: string, y: string) {
  return `radial-gradient(circle ${radius}px at ${x} ${y}, transparent 96%, black 100%)`
}

/** A cinema-pass card: scalloped corners plus a semicircle notch on each side of every TicketTear. */
export function Ticket({
  tone = 'steel',
  className,
  children,
  ...rest
}: HTMLAttributes<HTMLElement> & { tone?: 'steel' | 'violet' }) {
  const ref = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const paint = () => {
      const layers = [
        hole(CORNER_R, '0', '0'),
        hole(CORNER_R, '100%', '0'),
        hole(CORNER_R, '0', '100%'),
        hole(CORNER_R, '100%', '100%'),
      ]
      el.querySelectorAll<HTMLElement>('[data-tear]').forEach((tear) => {
        const y = `${tear.offsetTop}px`
        layers.push(hole(TEAR_R, '0', y), hole(TEAR_R, '100%', y))
      })
      el.style.setProperty('mask-image', layers.join(','))
      el.style.setProperty('-webkit-mask-image', layers.join(','))
      el.style.setProperty('mask-composite', 'intersect')
      el.style.setProperty('-webkit-mask-composite', 'source-in')
    }
    paint()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(paint)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return (
    <div className={styles.wrap}>
      <section ref={ref} className={cx(styles.ticket, styles[tone], className)} {...rest}>
        {children}
      </section>
    </div>
  )
}

export function TicketTear() {
  return <div data-tear="" className={styles.tear} aria-hidden="true" />
}
