import { ApiError } from '@/api/errors'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { cancelOrder, holdSeats } from '@/api/bookingOrders'
import { wsClient } from '@/api/client'
import { toSeatConfirmFields } from '@/api/mvc/seatConfirm'
import { fetchSeatLayout, parseAreaList } from '@/api/seatLayoutWs'
import { areaListXml, holdFailXml, holdOkXml, soldOutXml, statusOkXml } from '../seatLayout/__fixtures__/ws'
import { selectSeat } from '../seatLayout/selection'
import { createBookingFlow, FLOW_STORAGE_KEY, HOLD_TTL_MS, planConfirmation, type FlowConfig, type FlowPorts, type SeatChoice } from './bookingFlow'

const root = (xml: string) => new DOMParser().parseFromString(xml, 'text/xml').documentElement
const entry = { selection: { cinemaId: '0000000001', sessionId: 's1', experience: 'STANDARD', showDate: '2026-12-22', movieId: 'm1', quantity: 2 }, category: { id: '0000000002', name: 'Bachelor' } }
const who = { cinemaId: '0000000001', threeClass: 'x', userId: '0', deviceInfo: 'test' }

describe('parseAreaList (GetSeatLayoutNew)', () => {
  const layout = parseAreaList(root(areaListXml))
  it('builds Areas → Rows → Seats with price and the legacy seat value', () => {
    expect(layout.areas.map((a) => [a.description, a.categoryCode, a.price])).toEqual([['General', '0000000002', 3.5], ['Family', '0000000001', 5]])
    expect(layout.seats.get('A-1')?.seat.passingValue).toBe('#0000000002|1|0|0|1')
    expect(layout.seats.get('A-2')?.seat.state).toBe('sold')
  })
  it('keeps gaps at column positions and does not draw placeholders', () => {
    const row = layout.areas[0]?.rows.find((r) => r.name === 'B')
    expect(row?.cells.map((c) => c?.number ?? null)).toEqual(['1', null, '2', null])
  })
  it('reports sold out as empty and other refusals as api errors', () => {
    expect(() => parseAreaList(root(soldOutXml))).toThrowError(expect.objectContaining({ kind: 'empty' }))
    expect(() => parseAreaList(root('<AreaList><status><StatusID>0</StatusID><StatusDescription>We are unable to communicate</StatusDescription></status></AreaList>'))).toThrowError(expect.objectContaining({ kind: 'api' }))
  })
})

describe('seat confirmation planning', () => {
  const layout = parseAreaList(root(areaListXml))
  const base: SeatChoice = { layout, selected: ['A-1', 'A-3'], quantity: 2, category: 'general', sessionId: 's1', categoryId: '0000000002' }
  it('accepts a complete valid choice and prices it from the layout', () => {
    expect(planConfirmation(base)).toMatchObject({ ok: true, passingValues: ['#0000000002|1|0|0|1', '#0000000002|1|0|2|3'], order: { status: 'priced', seatsTotal: 7 } })
  })
  it.each([
    ['too few seats', { selected: ['A-1'] }, 'quantity'],
    ['a sold seat', { selected: ['A-1', 'A-2'] }, 'unavailable_seat'],
    ['a seat of another category', { selected: ['A-1', 'F-1'] }, 'unavailable_seat'],
  ])('rejects %s', (_n, patch, reason) => {
    expect(planConfirmation({ ...base, ...patch })).toEqual({ ok: false, reason })
  })
  it('builds the legacy MVC seat form fields and refuses malformed values', () => {
    expect(toSeatConfirmFields({ quantity: 2, passingValues: ['#a|1|0|0|1', '#a|1|0|2|3'] })).toEqual({ hddSelectedSeats: '#a|1|0|0|1#a|1|0|2|3', hddTicketQty: '2', strCancel: '0' })
    expect(() => toSeatConfirmFields({ quantity: 2, passingValues: ['#a|1|0|0|1'] })).toThrow(RangeError)
    expect(() => toSeatConfirmFields({ quantity: 1, passingValues: ['A1'] })).toThrow(RangeError)
  })
})

function setup(config: Partial<FlowConfig> = {}) {
  const store = new Map<string, string>()
  let clock = 1_000
  const ports = {
    hold: vi.fn(async () => ({ bookingInfoId: '501', userSessionId: 'abc123', seatList: 'A1, A3', ticketDescription: null, ticketQuantity: '2', singleTicketAmount: '3.50', totalTicketPrice: '7.00', totalPrice: '7.00' })),
    cancel: vi.fn(async () => true),
    mvcInit: vi.fn(async () => ({ steps: ['entry', 'category'] })),
    mvcConfirm: vi.fn(),
    storage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) },
    now: () => clock,
  } satisfies FlowPorts
  const flow = createBookingFlow(ports, { wsHoldEnabled: true, mvcHandoffEnabled: true, ...config })
  const layout = parseAreaList(root(areaListXml))
  let selected: string[] = []
  for (const key of ['A-1', 'A-3']) selected = selectSeat(layout, selected, key, 2, 'general').selected
  const choice: SeatChoice = { layout, selected, quantity: 2, category: 'general', sessionId: 's1', categoryId: '0000000002' }
  return { flow, ports, store, choice, advance: (ms: number) => void (clock += ms) }
}

describe('booking flow lifecycle (mocked ports)', () => {
  it('holds seats, keeps identifiers across steps and resumes them', async () => {
    const { flow, ports, store, choice } = setup()
    const result = await flow.confirmViaWs(choice, who)
    expect(result).toMatchObject({ status: 'held', record: { hold: { bookingInfoId: '501', userSessionId: 'abc123' } } })
    expect(ports.hold).toHaveBeenCalledWith(expect.objectContaining({ seats: '#0000000002|1|0|0|1#0000000002|1|0|2|3', quantity: 2, categoryId: '0000000002' }))
    expect(JSON.parse(store.get(FLOW_STORAGE_KEY) ?? '{}')).toMatchObject({ sessionId: 's1', seats: ['A-1', 'A-3'], phase: 'held' })
    expect(flow.resume('s1')?.hold?.bookingInfoId).toBe('501')
    expect(flow.resume('other')).toBeNull()
  })
  it('does nothing while a side-effect flag is off', async () => {
    const { flow, ports, choice } = setup({ wsHoldEnabled: false, mvcHandoffEnabled: false })
    expect(await flow.confirmViaWs(choice, who)).toEqual({ status: 'disabled' })
    expect(await flow.confirmViaMvc(choice, entry)).toEqual({ status: 'disabled' })
    expect(ports.hold).not.toHaveBeenCalled()
    expect(ports.mvcInit).not.toHaveBeenCalled()
    expect(ports.mvcConfirm).not.toHaveBeenCalled()
  })
  it('never calls the service for an invalid choice', async () => {
    const { flow, ports, choice } = setup()
    expect(await flow.confirmViaWs({ ...choice, selected: ['A-1'] }, who)).toEqual({ status: 'invalid', reason: 'quantity' })
    expect(ports.hold).not.toHaveBeenCalled()
  })
  it('blocks a second hold while the first is running', async () => {
    const { flow, ports, choice } = setup()
    ports.hold.mockImplementationOnce(() => new Promise(() => undefined))
    void flow.confirmViaWs(choice, who)
    expect(await flow.confirmViaWs(choice, who)).toEqual({ status: 'busy' })
  })
  it('never shows a raw error text; a non-API failure becomes a plain sentence', async () => {
    const { flow, ports, choice } = setup()
    ports.hold.mockRejectedValueOnce(new TypeError('x is not a function'))
    expect(await flow.confirmViaWs(choice, who)).toEqual({ status: 'failed', message: 'We could not hold your seats. Please go back and try again.' })
  })
  it('reports a failed hold without saving anything to cancel', async () => {
    const { flow, ports, store, choice } = setup()
    ports.hold.mockRejectedValueOnce(new Error('An error occured, Please select the seats again.'))
    expect(await flow.confirmViaWs(choice, who)).toEqual({ status: 'failed', message: 'We could not hold your seats. Please go back and try again.' })
    expect(store.size).toBe(0)
    expect(await flow.abandon()).toBe('nothing')
  })
  it('cancels an abandoned hold once and clears the record', async () => {
    const { flow, ports, store, choice } = setup()
    await flow.confirmViaWs(choice, who)
    expect(flow.pendingCancelId()).toBe('501')
    expect(await flow.abandon()).toBe('cancelled')
    expect(ports.cancel).toHaveBeenCalledWith('501')
    expect(store.size).toBe(0)
    expect(await flow.abandon()).toBe('nothing')
  })
  it('keeps the record when cancelling fails so it can be retried', async () => {
    const { flow, ports, store, choice } = setup()
    await flow.confirmViaWs(choice, who)
    ports.cancel.mockRejectedValue(new Error('network'))
    expect(await flow.abandon()).toBe('cancel_failed')
    expect(ports.cancel).toHaveBeenCalledTimes(2)
    expect(store.size).toBe(1)
  })
  it('forgets a hold older than the time limit', async () => {
    const { flow, choice, advance } = setup()
    await flow.confirmViaWs(choice, who)
    advance(HOLD_TTL_MS + 1)
    expect(flow.resume('s1')).toBeNull()
  })
  it('hands seats to the MVC site, records the handoff and never cancels it from React', async () => {
    const { flow, ports, choice } = setup()
    expect(await flow.confirmViaMvc(choice, entry)).toMatchObject({ status: 'handed-off', record: { phase: 'handed-off' } })
    expect(ports.mvcConfirm).toHaveBeenCalledWith({ quantity: 2, passingValues: ['#0000000002|1|0|0|1', '#0000000002|1|0|2|3'] })
    expect(flow.pendingCancelId()).toBeNull()
    expect(await flow.abandon()).toBe('nothing')
    expect(ports.cancel).not.toHaveBeenCalled()
  })
  it('starts the MVC session first and posts the seats only after that finished', async () => {
    const { flow, ports, choice } = setup()
    const order: string[] = []
    let finishInit: () => void = () => undefined
    ports.mvcInit.mockImplementationOnce(() => new Promise((resolve) => { finishInit = () => { order.push('init'); resolve({ steps: ['entry'] }) } }))
    ports.mvcConfirm.mockImplementationOnce(() => void order.push('confirm'))
    const pending = flow.confirmViaMvc(choice, entry)
    await Promise.resolve()
    expect(ports.mvcConfirm).not.toHaveBeenCalled()
    finishInit()
    expect(await pending).toMatchObject({ status: 'handed-off' })
    expect(order).toEqual(['init', 'confirm'])
    expect(ports.mvcInit).toHaveBeenCalledWith(entry)
  })
  it('reports a recorded handoff for that showing only, until reset or the booking cookie life ends', async () => {
    const { flow, choice, advance } = setup()
    expect(flow.handedOff('s1')).toBeNull()
    await flow.confirmViaMvc(choice, entry)
    expect(flow.handedOff('s1')).toMatchObject({ phase: 'handed-off', sessionId: 's1' })
    expect(flow.handedOff('other')).toBeNull()
    advance(HOLD_TTL_MS + 1)
    expect(flow.handedOff('s1')).toBeNull()
    await flow.confirmViaMvc(choice, entry).catch(() => undefined)
    flow.reset()
    expect(flow.handedOff('s1')).toBeNull()
  })
  it('stores no names, e-mail, mobile or password in the saved record', async () => {
    const { flow, store, choice } = setup()
    await flow.confirmViaMvc(choice, entry)
    expect(Object.keys(JSON.parse(store.get(FLOW_STORAGE_KEY) ?? '{}')).sort()).toEqual(['categoryId', 'heldAt', 'phase', 'quantity', 'seats', 'sessionId'])
  })
  it('sends no seats and saves nothing when the session start fails', async () => {
    const { flow, ports, store, choice } = setup()
    ports.mvcInit.mockRejectedValueOnce(new ApiError('Your booking session could not be started. Please choose your showtime again.', null, 'x'))
    expect(await flow.confirmViaMvc(choice, entry)).toEqual({ status: 'failed', message: 'Your booking session could not be started. Please choose your showtime again.' })
    expect(ports.mvcConfirm).not.toHaveBeenCalled()
    expect(store.size).toBe(0)
    expect(await flow.confirmViaMvc(choice, entry)).toMatchObject({ status: 'handed-off' }) // not stuck busy
  })
  it('stays busy after a handoff until reset, as when the browser restores the page from its cache', async () => {
    const { flow, ports, store, choice } = setup()
    await flow.confirmViaMvc(choice, entry)
    expect(await flow.confirmViaMvc(choice, entry)).toEqual({ status: 'busy' })
    flow.reset()
    expect(store.size).toBe(0)
    expect(await flow.confirmViaMvc(choice, entry)).toMatchObject({ status: 'handed-off' })
    expect(ports.mvcConfirm).toHaveBeenCalledTimes(2)
  })
})

describe('ASMX adapters over a mocked transport (integration)', () => {
  const calls: { op: string; body: string }[] = []
  beforeEach(() => {
    calls.length = 0
    const answers: Record<string, string> = { GetSeatLayoutNew: areaListXml, BookSeat: holdOkXml, CancelOrder: statusOkXml }
    vi.spyOn(wsClient, 'post').mockImplementation(async (url: string, body?: unknown) => {
      calls.push({ op: url.replace('/', ''), body: String(body) })
      return { data: answers[url.replace('/', '')] ?? '' }
    })
  })

  it('runs layout → select → hold → cancel through the real adapters and parsers', async () => {
    const layout = await fetchSeatLayout({ sessionId: 's1', categoryId: '0000000002', quantity: 2 })
    const choice: SeatChoice = { layout, selected: ['A-1', 'A-3'], quantity: 2, category: 'general', sessionId: 's1', categoryId: '0000000002' }
    const plan = planConfirmation(choice)
    expect(plan.ok).toBe(true)
    const hold = await holdSeats({ ...who, sessionId: 's1', categoryId: '0000000002', quantity: 2, seats: plan.ok ? plan.passingValues.join('') : '' })
    expect(hold).toMatchObject({ bookingInfoId: '501', userSessionId: 'abc123', totalPrice: '7.00' })
    expect(await cancelOrder(hold.bookingInfoId)).toBe(true)

    expect(calls.map((c) => c.op)).toEqual(['GetSeatLayoutNew', 'BookSeat', 'CancelOrder'])
    expect(new URLSearchParams(calls[0]?.body).get('selectedQty')).toBe('2')
    expect(new URLSearchParams(calls[0]?.body).get('categoryID')).toBe('0000000002')
    expect(new URLSearchParams(calls[1]?.body).get('seatQty')).toBe('2')
    expect(new URLSearchParams(calls[2]?.body).get('BookingInfoID')).toBe('501')
  })
  it('turns a refused hold into an error carrying the service words', async () => {
    vi.mocked(wsClient.post).mockResolvedValueOnce({ data: holdFailXml })
    await expect(holdSeats({ ...who, sessionId: 's1', categoryId: 'c', quantity: 1, seats: '#a|1|0|0|1' })).rejects.toThrow('An error occured, Please select the seats again.')
  })
  it('refuses to read a layout without a category and quantity, calling nothing', async () => {
    await expect(fetchSeatLayout({ sessionId: 's1' })).rejects.toMatchObject({ kind: 'unavailable' })
    expect(calls).toHaveLength(0)
  })
})
