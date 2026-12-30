import { ApiError } from '@/api/errors'
import type { HoldSeatsInput, SeatHold } from '@/api/bookingOrders'
import type { MvcInitInput } from '@/api/mvc/sessionInit'
import { toSeatConfirmFields, type SeatConfirmInput } from '@/api/mvc/seatConfirm'
import { maxSeats } from '@/config/booking'
import { isSelectable, priceLayoutOrder, type AreaFilter } from '../seatLayout/selection'
import type { SeatLayout } from '../seatLayout/types'
import type { Order } from '../pricing'

/**
 * Orchestration of Movie → Showtime → (order) → Seats → Login → Summary → Payment, with every Vista side effect behind a port so
 * the whole lifecycle is tested with mocks. Two ways to hold seats exist, and they are NOT interchangeable:
 *  - "mvc": post the chosen seats to the legacy seat page. The MVC site holds the order, sets its own cookie/session and
 *    continues to login and payment. This is the only path that can reach MVC login and payment.
 *  - "ws": ASMX BookSeat. Returns BookingInfoId/UserSessionID for React to keep and cancel, but it creates no MVC cookie, so it
 *    cannot continue into MVC login or payment.
 */

/** The legacy booking cookie lives 20 minutes (see api/mvc/bookingInit.ts); a React-held order is treated the same way. */
export const HOLD_TTL_MS = 20 * 60 * 1000
export const FLOW_STORAGE_KEY = 'sky.booking.flow'

export interface FlowPorts {
  hold: (input: HoldSeatsInput) => Promise<SeatHold>
  cancel: (bookingInfoId: string) => Promise<boolean>
  /** Sets the legacy booking cookie (entry POST, then category POST unless VIP). Must finish before mvcConfirm. */
  mvcInit: (input: MvcInitInput) => Promise<unknown>
  /** Posts the seats (the first request that holds them). Rejects, with a message for the visitor, unless the server accepted them. */
  mvcConfirm: (input: SeatConfirmInput) => Promise<unknown>
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
  now: () => number
}

export interface FlowConfig {
  /** Allows the ASMX BookSeat hold. Off until a live run is approved. */
  wsHoldEnabled: boolean
  /** Allows the handoff to the legacy seat page. Mirrors VITE_MVC_BOOKING_HANDOFF. */
  mvcHandoffEnabled: boolean
  ttlMs?: number
}

/** Only identifiers and the seat list are stored: no names, emails, tokens or card data. */
export interface FlowRecord {
  sessionId: string
  categoryId: string
  quantity: number
  seats: string[]
  phase: 'held' | 'handed-off'
  heldAt: number
  hold?: Pick<SeatHold, 'bookingInfoId' | 'userSessionId' | 'totalPrice'>
}

export interface SeatChoice {
  layout: SeatLayout
  selected: string[]
  quantity: number
  category: AreaFilter
  sessionId: string
  categoryId: string
}

export type ConfirmationPlan =
  | { ok: true; passingValues: string[]; order: Order }
  | { ok: false; reason: 'quantity' | 'unavailable_seat' | 'missing_seat_value' | 'price_unavailable' }

/** Checks a choice against the layout without touching the network. Prices shown come from the layout only. */
export function planConfirmation(choice: SeatChoice): ConfirmationPlan {
  if (choice.selected.length < 1 || choice.selected.length > maxSeats || choice.selected.length !== choice.quantity) return { ok: false, reason: 'quantity' }
  if (!choice.selected.every((key) => isSelectable(choice.layout, key, choice.category))) return { ok: false, reason: 'unavailable_seat' }
  const passingValues = choice.selected.map((key) => choice.layout.seats.get(key)?.seat.passingValue)
  if (passingValues.some((value) => !value)) return { ok: false, reason: 'missing_seat_value' }
  return { ok: true, passingValues: passingValues as string[], order: priceLayoutOrder(choice.layout, choice.selected) }
}

export type ConfirmResult =
  | { status: 'held'; record: FlowRecord }
  | { status: 'handed-off'; record: FlowRecord }
  | { status: 'disabled' | 'busy' }
  | { status: 'invalid'; reason: Extract<ConfirmationPlan, { ok: false }>['reason'] }
  | { status: 'failed'; message: string }

export type AbandonResult = 'nothing' | 'cancelled' | 'cancel_failed'

function readRecord(storage: FlowPorts['storage']): FlowRecord | null {
  try {
    const value: unknown = JSON.parse(storage.getItem(FLOW_STORAGE_KEY) ?? 'null')
    if (typeof value !== 'object' || value === null) return null
    const record = value as Partial<FlowRecord>
    const valid =
      typeof record.sessionId === 'string' && typeof record.categoryId === 'string' && Number.isInteger(record.quantity) &&
      Array.isArray(record.seats) && (record.phase === 'held' || record.phase === 'handed-off') && typeof record.heldAt === 'number'
    return valid ? (record as FlowRecord) : null
  } catch {
    return null
  }
}

export function createBookingFlow(ports: FlowPorts, config: FlowConfig) {
  const ttl = config.ttlMs ?? HOLD_TTL_MS
  let busy = false

  const save = (record: FlowRecord) => ports.storage.setItem(FLOW_STORAGE_KEY, JSON.stringify(record))

  /** The saved booking for this session, or null when absent, for another session, or older than the time limit. */
  function resume(sessionId: string): FlowRecord | null {
    const record = readRecord(ports.storage)
    if (!record || record.sessionId !== sessionId) return null
    if (ports.now() - record.heldAt > ttl) {
      ports.storage.removeItem(FLOW_STORAGE_KEY)
      return null
    }
    return record
  }

  async function confirmViaWs(choice: SeatChoice, who: Pick<HoldSeatsInput, 'cinemaId' | 'threeClass' | 'userId' | 'deviceInfo'>): Promise<ConfirmResult> {
    if (!config.wsHoldEnabled) return { status: 'disabled' }
    if (busy) return { status: 'busy' }
    const plan = planConfirmation(choice)
    if (!plan.ok) return { status: 'invalid', reason: plan.reason }
    busy = true
    try {
      const hold = await ports.hold({
        ...who,
        sessionId: choice.sessionId,
        categoryId: choice.categoryId,
        quantity: choice.quantity,
        seats: plan.passingValues.join(''),
      })
      const record: FlowRecord = {
        sessionId: choice.sessionId,
        categoryId: choice.categoryId,
        quantity: choice.quantity,
        seats: choice.selected,
        phase: 'held',
        heldAt: ports.now(),
        hold: { bookingInfoId: hold.bookingInfoId, userSessionId: hold.userSessionId, totalPrice: hold.totalPrice },
      }
      save(record)
      return { status: 'held', record }
    } catch (error) {
      return { status: 'failed', message: error instanceof ApiError ? error.message : 'We could not hold your seats. Please go back and try again.' }
    } finally {
      busy = false
    }
  }

  async function confirmViaMvc(choice: SeatChoice, entry: MvcInitInput): Promise<ConfirmResult> {
    if (!config.mvcHandoffEnabled) return { status: 'disabled' }
    if (busy) return { status: 'busy' }
    const plan = planConfirmation(choice)
    if (!plan.ok) return { status: 'invalid', reason: plan.reason }
    try {
      toSeatConfirmFields({ quantity: choice.quantity, passingValues: plan.passingValues }) // validate before leaving
      busy = true
      // The seat-confirm POST is only allowed once the booking cookie exists, so nothing is sent if this step fails.
      await ports.mvcInit(entry)
      const record: FlowRecord = { sessionId: choice.sessionId, categoryId: choice.categoryId, quantity: choice.quantity, seats: choice.selected, phase: 'handed-off', heldAt: ports.now() }
      save(record)
      await ports.mvcConfirm({ quantity: choice.quantity, passingValues: plan.passingValues })
      return { status: 'handed-off', record }
    } catch (error) {
      busy = false
      ports.storage.removeItem(FLOW_STORAGE_KEY)
      return { status: 'failed', message: error instanceof ApiError ? error.message : 'We could not hold your seats. Please go back and try again.' }
    }
  }

  /**
   * The booking already handed to the MVC site for this showing, still inside the booking cookie's life. While it exists, a second
   * seat-confirm would open a second Vista hold and replace the booking cookie, so the UI must not offer it.
   */
  function handedOff(sessionId: string): FlowRecord | null {
    const record = resume(sessionId)
    return record?.phase === 'handed-off' ? record : null
  }

  /** Lets the handoff run again, for example when the browser restores this page from its back/forward cache. */
  function reset() {
    busy = false
    const record = readRecord(ports.storage)
    if (record?.phase === 'handed-off') ports.storage.removeItem(FLOW_STORAGE_KEY)
  }

  /**
   * Releases a React-held order. A handed-off booking belongs to the MVC site, which cancels it itself, so it is left alone.
   * Idempotent: the record is removed only once the service confirms, so a failed cancel can be retried.
   */
  async function abandon(): Promise<AbandonResult> {
    const record = readRecord(ports.storage)
    if (!record?.hold || record.phase !== 'held') return 'nothing'
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        if (await ports.cancel(record.hold.bookingInfoId)) {
          ports.storage.removeItem(FLOW_STORAGE_KEY)
          return 'cancelled'
        }
      } catch {
        // try once more, then report
      }
    }
    return 'cancel_failed'
  }

  /** The id to cancel on page exit (sendBeacon cannot await). Null when nothing is held by React. */
  function pendingCancelId(): string | null {
    const record = readRecord(ports.storage)
    return record?.phase === 'held' ? (record.hold?.bookingInfoId ?? null) : null
  }

  return { resume, handedOff, confirmViaWs, confirmViaMvc, reset, abandon, pendingCancelId }
}

export type BookingFlow = ReturnType<typeof createBookingFlow>
