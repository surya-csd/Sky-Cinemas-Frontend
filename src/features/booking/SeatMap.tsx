import { Fragment, useRef } from 'react'
import { cx } from '@/components/ui/cx'
import { ScrollHint } from '@/components/ui/ScrollHint'
import styles from './SeatMap.module.css'
import { allowsSection, type SeatCategory } from './seatModel'
import { money, seatName, type SeatPlan } from './types'

interface Props {
  plan: SeatPlan
  vip: boolean
  selected: string[]
  zoom: number
  category: SeatCategory
  onToggle: (seat: string) => void
}

export function SeatMap({ plan, vip, selected, zoom, category, onToggle }: Props) {
  const scroller = useRef<HTMLDivElement>(null)
  return (
    <>
    <ScrollHint target={scroller} />
    <div ref={scroller} className={styles.scroll} tabIndex={0} role="group" aria-label="Seat map">
      <div className={styles.plane} style={{ zoom }}>
        <div className={styles.map}>
        {/* The screen is at the bottom, so the rows nearest it come last. */}
        {[...plan.sections].reverse().map((section) => (
          <section key={section.name} className={cx(styles.section, !allowsSection(section, vip, category) && styles.blockedSection, section.family && styles.familySection, vip && styles.vipSection)}>
            <h3 className={styles.name}>
              {section.name} • {section.rows.reduce((sum, row) => sum + row.seats - row.taken.length, 0)} Available{' '}
              <span>{money(section.price)} / seat</span>
            </h3>
            {[...section.rows].reverse().map((row) => (
              <div key={row.label} className={styles.row}>
                <span aria-hidden="true">{row.label}</span>
                {Array.from({ length: row.seats }, (_, index) => {
                  const number = index + 1
                  const seat = `${row.label}-${number}`
                  const taken = row.taken.includes(number)
                  const chosen = selected.includes(seat)
                  const allowed = allowsSection(section, vip, category)
                  // Standard rows have one centre aisle; VIP loungers come in pairs.
                  const gap = vip ? number % 2 === 0 && number < row.seats : number === row.seats / 2
                  return (
                    <Fragment key={seat}>
                    <button
                      type="button"
                      className={cx(
                        styles.seat,
                        vip && styles.lounger,
                        section.family && styles.family,
                        taken && styles.taken,
                        !taken && !allowed && styles.blocked,
                        chosen && styles.selected,
                      )}
                      disabled={taken || !allowed}
                      aria-pressed={chosen}
                      aria-label={`${section.name} seat ${seatName(seat)}${taken ? ', booked' : !allowed ? `, not available for ${category} tickets` : ''}`}
                      onClick={() => onToggle(seat)}
                    >
                      {vip ? (
                        <svg viewBox="0 0 44 58" className={styles.chair} aria-hidden="true">
                          <rect x="0.8" y="20" width="5" height="22" rx="2" className={styles.wood} />
                          <rect x="38.2" y="20" width="5" height="22" rx="2" className={styles.wood} />
                          <circle cx="3.3" cy="24" r="1.6" className={styles.lamp} />
                          <circle cx="40.7" cy="24" r="1.6" className={styles.lamp} />
                          <rect x="8" y="2" width="28" height="31" rx="8" />
                          <rect x="14" y="7" width="16" height="12" rx="4.5" className={styles.pillow} />
                          <path className={styles.tuft} d="M17 23v8M22 23v8M27 23v8" />
                          <rect x="5" y="16" width="7" height="28" rx="3.5" />
                          <rect x="32" y="16" width="7" height="28" rx="3.5" />
                          <rect x="10" y="35" width="24" height="12" rx="5" />
                          <rect x="11" y="48" width="22" height="8" rx="4" className={styles.foot} />
                          <path className={styles.cross} d="M17 38l10 8M27 38l-10 8" />
                        </svg>
                      ) : (
                        <svg viewBox="0 0 32 32" className={styles.chair} aria-hidden="true">
                          <rect x="7" y="2" width="18" height="16" rx="5.5" />
                          <rect x="11" y="5" width="10" height="6" rx="3" className={styles.pillow} />
                          <rect x="2.5" y="12" width="7" height="14" rx="3.5" />
                          <rect x="22.5" y="12" width="7" height="14" rx="3.5" />
                          <rect x="6" y="17" width="20" height="9" rx="3.5" />
                          <rect x="8" y="27" width="16" height="4" rx="2" className={styles.foot} />
                          <path className={styles.detail} d="M10 21h12" />
                          <path className={styles.cross} d="M11 20l10 4M21 20l-10 4" />
                        </svg>
                      )}
                      <span className={styles.number}>{vip ? `S${number}` : number}</span>
                    </button>
                    {gap && vip && <span className={styles.table} aria-hidden="true" />}
                    {gap && !vip && <span className={styles.aisle} aria-hidden="true" />}
                    </Fragment>
                  )
                })}
                <span aria-hidden="true">{row.label}</span>
              </div>
            ))}
          </section>
        ))}
        </div>
        <div className={styles.screen} aria-hidden="true">
          <span>Cinema screen • Front of the hall</span>
        </div>
      </div>
    </div>
    </>
  )
}
