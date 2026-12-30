import { Minus, Plus, RefreshCw, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Alert, Button, ButtonLink, Checkbox, EmptyState, Panel, SkeletonSeatMap, SkeletonSummary, Ticket, TicketTear } from '@/components/ui'
import { venue } from '@/content/site'
import { Poster } from '@/features/movies/Poster'
import styles from './Booking.module.css'
import { BookingFrame } from './BookingFrame'
import { bookingSteps, screeningLine } from './steps'
import { SeatMap } from './SeatMap'
import { SeatTerms } from './SeatTerms'
import { TermsDialog } from './TermsDialog'
import { ShowtimeSwitcher } from './ShowtimeSwitcher'
import { SeatScene } from './SeatScene'
import type { SeatCategory } from './seatModel'
import { priceOrder } from './pricing'
import { SeatLayoutMap } from './seatLayout/SeatLayoutMap'
import type { SeatLayoutState } from './seatLayout/load'
import { layoutToHallSeats } from './seatLayout/to3d'
import { SeatLegend } from './seatLayout/SeatLegend'
import layoutStyles from './seatLayout/SeatLayout.module.css'
import { type AreaFilter, countSelectable, describeSelection, priceLayoutOrder, rejectionMessage, selectSeat } from './seatLayout/selection'
import { money, seatName, type BookingContext, type SeatPlan } from './types'

interface Props {
  context: BookingContext
  /** Null when the live seat plan cannot be read. */
  plan: SeatPlan | null
  quantity: number
  selected: string[]
  onSelect: (seats: string[]) => void
  back: string
  next: string
  /** Seats from an earlier choice that are gone. */
  dropped?: number
  category?: SeatCategory
  /** Seat layout from the Areas → Rows → Seats response. Takes the place of `plan` when given. */
  layout?: SeatLayoutState
  /** When given, Continue calls this instead of following `next` (used to hand the seats to the booking server). */
  onContinue?: () => void
  continueError?: string | null
  /** True while the seats are being held on the booking server: Continue is disabled. */
  busy?: boolean
  /** Set when the seats are already held (for example after the browser Back button). */
  held?: { continueTo: string; onStartOver: () => void }
}

export function SeatsView({ context, plan, quantity, selected, onSelect, back, next, dropped = 0, category = 'general', layout, onContinue, continueError, busy = false, held }: Props) {
  const [zoom, setZoom] = useState(1)
  const [agreed, setAgreed] = useState(false)
  const [termsOpen, setTermsOpen] = useState(false)
  const [view, setView] = useState<'2d' | '3d'>('2d')
  const [notice, setNotice] = useState<string | null>(null)
  const [notice3d, setNotice3d] = useState<string | null>(null)
  const ready = layout?.status === 'ready' ? layout.layout : null
  // A VIP session is one class of seat, so the Family/General split does not apply to it.
  const filter: AreaFilter = context.isVip ? 'vip' : category
  const hall = useMemo(() => (ready ? layoutToHallSeats(ready, context.isVip, filter) : undefined), [ready, context.isVip, filter])
  const hasMap = Boolean(plan) || Boolean(ready)
  const order = ready ? priceLayoutOrder(ready, selected) : priceOrder(plan, selected)
  const excess = Math.max(0, selected.length - quantity)
  const canContinue = selected.length >= 1 && excess === 0
  const selectable = ready ? countSelectable(ready, filter) : 0
  const loadingMap = Boolean(layout) && !plan && layout?.status === 'loading'
  const total = order.status === 'priced' ? order.seatsTotal : null
  const areas = ready && selected.length > 0 ? describeSelection(ready, selected) : []
  const categoryLabel = context.isVip ? 'VIP' : category === 'family' ? 'Family' : areas[0]?.area.description || 'Standard'
  const summaryInView = useSummaryInView()
  const heading = context.isVip ? 'Select Your VIP Seats' : 'Select Your Seats'

  // Once the requested number is reached, a new pick replaces the oldest one.
  const toggle = (seat: string) => {
    if (ready) {
      const result = selectSeat(ready, selected, seat, quantity, filter)
      setNotice(result.rejected ? rejectionMessage(result.rejected, quantity) : null)
      if (!result.rejected) onSelect(result.selected)
      return
    }
    onSelect(selected.includes(seat) ? selected.filter((item) => item !== seat) : [...selected, seat].slice(-quantity))
  }

  return (
    <BookingFrame
      title={heading}
      back={{ to: back, label: 'Movie' }}
      steps={bookingSteps}
      current={1}
      hasProgress={selected.length > 0}
    >
      <div className={styles.columns}>
        <div className={styles.stack}>
          <Panel edge={context.isVip ? 'violet' : 'gold'} id="seat-map">
            <div className={styles.head}>
              <div>
                <h1 className={styles.heading}>{heading}</h1>
                <p className={styles.muted}>
                  {context.title} • {screeningLine(context)}
                  {plan && ` • ${plan.capacity} Seats`}
                </p>
              </div>
              <div className={styles.zoom}>
                <div className={styles.views} role="group" aria-label="Seat map view">
                  {(['2d', '3d'] as const).map((value) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={view === value}
                      className={styles.viewButton}
                      disabled={!hasMap}
                      onClick={() => {
                        setNotice3d(null)
                        setView(value)
                      }}
                    >
                      {value.toUpperCase()}
                    </button>
                  ))}
                </div>
                <Button variant="secondary" aria-label="Zoom out" disabled={!hasMap || view === '3d' || zoom <= 0.7} onClick={() => setZoom(zoom - 0.3)}>
                  <Minus size={14} />
                </Button>
                <output aria-label="Zoom level">{Math.round(zoom * 100)}%</output>
                <Button variant="secondary" aria-label="Zoom in" disabled={!hasMap || view === '3d' || zoom >= 2.1} onClick={() => setZoom(zoom + 0.3)}>
                  <Plus size={14} />
                </Button>
              </div>
            </div>
            <ShowtimeSwitcher key={context.sessionId} context={context} category={category} />
            {zoom > 1 && view === '2d' && hasMap && <p className={styles.muted}>Swipe the map sideways to see more seats.</p>}
            {notice3d && <Alert tone="info">{notice3d}</Alert>}
            {dropped > 0 && (
              <Alert tone="info">
                {dropped} seat{dropped === 1 ? ' is' : 's are'} no longer available. Please choose again.
              </Alert>
            )}
            {layout && !plan ? (
              layout.status === 'loading' ? (
                <SkeletonSeatMap />
              ) : layout.status === 'error' ? (
                <EmptyState title={layout.kind === 'timeout' ? 'Seat map timed out' : layout.kind === 'empty' ? 'No seats to show' : 'Seat map unavailable'}>
                  <p>{layout.kind === 'unavailable' ? 'Live seat availability is not connected yet, so seats cannot be chosen online. Please visit the Box Office.' : layout.message}</p>
                  {layout.kind !== 'unavailable' && layout.kind !== 'empty' && (
                    <Button variant="secondary" onClick={layout.retry}>
                      <RefreshCw size={14} aria-hidden="true" /> Try again
                    </Button>
                  )}
                </EmptyState>
              ) : view === '3d' ? (
                <SeatScene
                  hall={hall}
                  vip={context.isVip}
                  category={category}
                  selected={selected}
                  maxSeats={quantity}
                  movieId={context.movieId}
                  onToggle={toggle}
                  notice={notice}
                  onFail={() => {
                    setNotice3d('The 3D view could not start just now, so the 2D seat map is shown. Choose 3D again to retry.')
                    setView('2d')
                  }}
                />
              ) : (
                <SeatLayoutMap layout={layout.layout} category={filter} selected={selected} zoom={zoom} onToggle={toggle} screenName={context.screen} vip={context.isVip} />
              )
            ) : plan ? (
              view === '3d' ? (
                <SeatScene
                  plan={plan}
                  vip={context.isVip}
                  category={category}
                  selected={selected}
                  maxSeats={quantity}
                  movieId={context.movieId}
                  onToggle={toggle}
                  notice={notice}
                  onFail={() => {
                    setNotice3d('The 3D view could not start just now, so the 2D seat map is shown. Choose 3D again to retry.')
                    setView('2d')
                  }}
                />
              ) : (
                <SeatMap plan={plan} vip={context.isVip} category={category} selected={selected} zoom={zoom} onToggle={toggle} />
              )
            ) : (
              <EmptyState title="Seat map unavailable">
                <p>Live seat availability is not connected yet, so seats cannot be chosen online. Please visit the Box Office.</p>
              </EmptyState>
            )}
            {ready && selectable === 0 && <Alert tone="warning">No seats are available for this ticket category on this screening.</Alert>}
            {notice && (
              <p className={layoutStyles.notice} role="status">
                {notice}
              </p>
            )}
            {ready ? (
              <SeatLegend layout={ready} vip={context.isVip} />
            ) : (
            <ul className={styles.legend}>
              <li data-seat="general">{context.isVip ? 'VIP lounger' : 'General'}</li>
              {!context.isVip && <li data-seat="family">Family</li>}
              <li data-seat="selected">Selected</li>
              <li data-seat="taken">Booked</li>
              {hasMap && <li data-seat="blocked">Other category</li>}
            </ul>
            )}
          </Panel>
          <SeatTerms />
        </div>

        <Ticket tone="steel" className={styles.summary} aria-label="Booking summary" id="seat-summary">
          <header className={styles.ticketHead}>
            <p className={styles.brand}>SKY Cinemas</p>
            <h2 className={styles.ticketTitle}>Booking Summary</h2>
          </header>
          {loadingMap ? (
            <SkeletonSummary />
          ) : (
            <>
          <div className={styles.film}>
            <div className={styles.thumb}>
              <Poster src={context.posterUrl} title={context.title} />
            </div>
            <div className={styles.filmText}>
              <strong className={styles.filmTitle}>{context.title}</strong>
              <p className={styles.screening}>{screeningLine(context)}</p>
              <p className={styles.screening}>{[context.rating, context.meta].filter(Boolean).join(' • ')}</p>
              <p className={styles.screening}>{venue.eyebrow}</p>
              <p className={styles.screening}>Category: {categoryLabel}</p>
            </div>
          </div>
          <TicketTear />
          <div className={styles.seatsBlock}>
            <div className={styles.seatsHead}>
              <h3 className={styles.label}>
                Selected Seats: {selected.length} <small className={styles.muted}>(max {quantity})</small>
              </h3>
              <Button variant="ghost" disabled={selected.length === 0} onClick={() => onSelect([])}>
                Clear
              </Button>
            </div>
            {selected.length === 0 ? (
              <p className={styles.muted}>No seats selected</p>
            ) : (
              <ul className={styles.chips}>
                {selected.map((seat) => (
                  <li key={seat}>
                    <Button variant="secondary" aria-label={`Remove seat ${seatName(seat)}`} onClick={() => toggle(seat)}>
                      {seatName(seat)} <X size={12} aria-hidden="true" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            {ready && selected.length > 0 && (
              <ul className={layoutStyles.summaryList} aria-label="Selected areas">
                {describeSelection(ready, selected).map(({ area, seats }) => (
                  <li key={`${area.number}-${area.categoryCode}`}>
                    <strong>{area.description || 'Seating'}</strong>: {seats.map(seatName).join(', ')}
                    {area.price !== null && ` • ${money(area.price)} each`}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <p className={styles.total}>
            <span>TOTAL PAYABLE</span>
            <strong>{total !== null ? money(total) : selected.length === 0 ? money(0) : 'Price unavailable'}</strong>
          </p>
          {total !== null && selected.length > 0 && <p className={styles.muted}>Final amount based on your selected seats.</p>}
          <div className={styles.stub}>
            <Checkbox
              label={
                <>
                  I agree to the{' '}
                  <button type="button" className={styles.termsButton} onClick={() => setTermsOpen(true)}>
                    Terms &amp; Conditions
                  </button>
                  .
                </>
              }
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
            />
            {excess > 0 && (
              <Alert tone="warning">
                {selected.length} seats are selected, but a booking can hold at most {quantity}. Remove {excess} seat{excess === 1 ? '' : 's'} to continue.
              </Alert>
            )}
            {selected.length === quantity && excess === 0 && !notice && (
              <p className={styles.muted} role="status">
                You have chosen the maximum of {quantity} seats. Remove a seat to pick a different one.
              </p>
            )}
            {continueError && <Alert tone="danger">{continueError}</Alert>}
            {held ? (
              <>
                <Alert tone="info">Your seats are already reserved for the next step.</Alert>
                <ButtonLink to={held.continueTo}>Continue to Payment →</ButtonLink>
                <Button variant="ghost" onClick={held.onStartOver}>Choose different seats</Button>
              </>
            ) : agreed && canContinue && !busy ? (
              onContinue ? (
                <Button onClick={onContinue}>Continue to Payment →</Button>
              ) : (
                <ButtonLink to={next}>Continue to Payment →</ButtonLink>
              )
            ) : (
              <Button disabled loading={busy}>{busy ? 'Reserving your seats…' : 'Continue to Payment →'}</Button>
            )}
            {hasMap ? (
              <p className={styles.muted}>Click any seat or chip above to add or remove it.</p>
            ) : (
              <Alert tone="info">No seats are held and nothing is charged.</Alert>
            )}
          </div>
            </>
          )}
          <TicketTear />
          <span className={styles.barcode} aria-hidden="true" />
        </Ticket>
      </div>
      {!loadingMap && hasMap && !summaryInView && !held && (
        <div className={styles.mobileBar} role="region" aria-label="Your selection">
          <div className={styles.mobileBarText}>
            <span>{selected.length === 0 ? 'No seats selected' : `${selected.length} seat${selected.length === 1 ? '' : 's'}: ${selected.map(seatName).join(', ')}`}</span>
            <strong>{total !== null ? money(total) : money(0)}</strong>
          </div>
          <a className={styles.mobileBarLink} href="#seat-summary">
            {selected.length === 0 ? 'View summary' : 'Review & continue'}
          </a>
        </div>
      )}
      <TermsDialog open={termsOpen} onClose={() => setTermsOpen(false)} />
    </BookingFrame>
  )
}

/** True while the booking summary is on screen, so the compact bottom bar (phones) is only shown when the summary is out of sight. */
function useSummaryInView() {
  const [inView, setInView] = useState(false)
  useEffect(() => {
    const el = document.getElementById('seat-summary')
    if (!el || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(([entry]) => setInView(Boolean(entry?.isIntersecting)), { threshold: 0.05 })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  return inView
}
