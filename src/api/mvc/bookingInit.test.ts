// MOCKED tests: nothing here is posted to the real site; no booking cookie is created.
import { describe, expect, it, vi } from 'vitest'
import { classifyInitPath, expectedInitPath, startBooking, toBookingInitFields, validateBookingSelection, type BookingSelection } from './bookingInit'
import { movieInfoBookingRoute } from './endpoints'
import { buildHandoffForm } from './handoff'
import { encodeMvcForm } from './mvcClient'

const valid: BookingSelection = {
  cinemaId: '0000000001',
  sessionId: '113264',
  experience: 'STANDARD',
  showDate: '2026-12-21',
  movieId: '9999001580',
  quantity: 2,
}

describe('legacy entry route', () => {
  it('matches the legacy MovieInfoBook route', () => {
    expect(movieInfoBookingRoute('9999001580')).toBe('/movie-information/date-time-quantity/m/9999001580/NowShowing')
    expect(movieInfoBookingRoute('9999001580', 'VIP')).toBe('/movie-information/date-time-quantity/m/9999001580/VIP')
  })
})

describe('validateBookingSelection', () => {
  it('accepts a complete selection', () => {
    expect(validateBookingSelection(valid)).toEqual([])
  })

  it('requires every field the legacy server reads, including a non-null experience', () => {
    expect(validateBookingSelection({})).toEqual(['cinema', 'session', 'experience', 'date', 'movie', 'quantity'])
    expect(validateBookingSelection({ ...valid, experience: null })).toEqual(['experience'])
  })

  it('rejects bad dates and quantities', () => {
    expect(validateBookingSelection({ ...valid, showDate: '21/12/2026' })).toEqual(['date'])
    expect(validateBookingSelection({ ...valid, quantity: 0 })).toEqual(['quantity'])
    expect(validateBookingSelection({ ...valid, quantity: 11 })).toEqual(['quantity'])
    expect(validateBookingSelection({ ...valid, quantity: 1.5 })).toEqual(['quantity'])
  })
})

describe('toBookingInitFields', () => {
  it('maps to the legacy field names, all strings, show time empty as on the legacy form', () => {
    expect(toBookingInitFields(valid)).toEqual({
      strBookingCinema: '0000000001',
      strBookingExperience: 'STANDARD',
      strBookingSession: '113264',
      strBookingShowDate: '2026-12-21',
      strBookingShowTime: '',
      strBookingMovie: '9999001580',
      strBookingQty: '2',
    })
  })

  it('never builds a half-filled form', () => {
    expect(() => toBookingInitFields({ ...valid, sessionId: '' })).toThrow(RangeError)
  })

  it('serializes form-encoded and drops anything that is not a legacy field', () => {
    const body = encodeMvcForm('bookingInit', { ...toBookingInitFields(valid), strPrice: '9', DisplayCost: '9' })
    expect(body.get('strBookingSession')).toBe('113264')
    expect(body.has('strPrice')).toBe(false)
    expect(body.has('DisplayCost')).toBe(false)
  })
})

describe('classifyInitPath', () => {
  it('knows where each experience should land', () => {
    expect(expectedInitPath('STANDARD')).toBe('/book-now/select-category')
    expect(expectedInitPath('vip')).toBe('/book-now/select-category/seat-selection')
  })

  it('classifies the legacy redirects', () => {
    expect(classifyInitPath('/book-now/select-category', 'STANDARD')).toBe('accepted')
    expect(classifyInitPath('/book-now/select-category/seat-selection', 'VIP')).toBe('accepted')
    expect(classifyInitPath('/', 'STANDARD')).toBe('missing_fields')
    expect(classifyInitPath('/error/sessionfail', 'STANDARD')).toBe('session_failed')
    expect(classifyInitPath('/error/unexpectederror/x', 'STANDARD')).toBe('error')
    // A Standard show must not be treated as accepted if it landed on the VIP page.
    expect(classifyInitPath('/book-now/select-category/seat-selection', 'STANDARD')).toBe('error')
  })
})

describe('startBooking handoff form', () => {
  it('builds a POST to the entry route with the legacy fields', () => {
    const form = buildHandoffForm(movieInfoBookingRoute(valid.movieId), 'bookingInit', toBookingInitFields(valid))
    expect(form.method).toBe('post')
    expect(form.getAttribute('action')).toBe('/movie-information/date-time-quantity/m/9999001580/NowShowing')
    expect(form.querySelectorAll('input')).toHaveLength(7)
  })

  it('navigates only through a submitted form, and refuses an invalid selection', () => {
    const submit = vi.spyOn(HTMLFormElement.prototype, 'submit').mockImplementation(() => {})
    startBooking(valid)
    expect(submit).toHaveBeenCalledTimes(1)
    expect(() => startBooking({ ...valid, quantity: 0 })).toThrow(RangeError)
    expect(submit).toHaveBeenCalledTimes(1)
    submit.mockRestore()
  })
})

// ---- Phase 3: Quick Booking wiring (all mocked) ----
import { isClassifiedExperience, resetBookingStart, startBookingGuarded, toLegacySelection } from './bookingInit'

const showtime = { sessionId: '113264', startsAt: '2026-12-21T18:00:00', screen: null, experience: 'STANDARD' as string | null, seatsAvailable: null }

describe('toLegacySelection (Quick Booking data to legacy fields)', () => {
  it('maps the chosen showtime, date, movie and quantity, with the configured cinema', () => {
    const selection = toLegacySelection({ session: showtime, movieId: '9999001580', date: '2026-12-21', quantity: '2' })
    expect(selection).toEqual({ cinemaId: '0000000001', sessionId: '113264', experience: 'STANDARD', showDate: '2026-12-21', movieId: '9999001580', quantity: 2 })
    expect(toBookingInitFields(selection as BookingSelection).strBookingShowTime).toBe('')
  })

  it('leaves missing data missing so validation catches it', () => {
    expect(validateBookingSelection(toLegacySelection({ session: undefined, movieId: '', date: '', quantity: '' }))).toEqual(['session', 'experience', 'date', 'movie', 'quantity'])
  })
})

describe('experience must be explicitly classified', () => {
  it('accepts only STANDARD and VIP, in any case', () => {
    expect(isClassifiedExperience('standard')).toBe(true)
    expect(isClassifiedExperience(' VIP ')).toBe(true)
    for (const value of [null, undefined, '', 'IMAX', 'OTHER']) expect(isClassifiedExperience(value)).toBe(false)
  })

  it('refuses an unclassified showtime instead of guessing', () => {
    const selection = toLegacySelection({ session: { ...showtime, experience: null }, movieId: '9999001580', date: '2026-12-21', quantity: '2' })
    expect(validateBookingSelection(selection)).toEqual(['experience'])
  })

  it('sends the experience upper-cased, as the server compares it', () => {
    expect(toBookingInitFields({ ...valid, experience: 'vip' }).strBookingExperience).toBe('VIP')
  })
})

describe('startBookingGuarded', () => {
  const good = toLegacySelection({ session: showtime, movieId: '9999001580', date: '2026-12-21', quantity: '2' })

  it('does nothing while the integration flag is off', () => {
    const submit = vi.spyOn(HTMLFormElement.prototype, 'submit').mockImplementation(() => {})
    expect(startBookingGuarded(good, false)).toBe('disabled')
    expect(submit).not.toHaveBeenCalled()
    submit.mockRestore()
  })

  it.each([
    ['session', { ...good, sessionId: '' }],
    ['movie', { ...good, movieId: '' }],
    ['quantity', { ...good, quantity: 11 }],
    ['experience', { ...good, experience: null }],
  ])('refuses an invalid %s', (_name, selection) => {
    const submit = vi.spyOn(HTMLFormElement.prototype, 'submit').mockImplementation(() => {})
    resetBookingStart()
    expect(startBookingGuarded(selection, true)).toBe('invalid')
    expect(submit).not.toHaveBeenCalled()
    submit.mockRestore()
  })

  it('submits once and blocks a double submission', () => {
    const submit = vi.spyOn(HTMLFormElement.prototype, 'submit').mockImplementation(() => {})
    resetBookingStart()
    expect(startBookingGuarded(good, true)).toBe('started')
    expect(startBookingGuarded(good, true)).toBe('already_started')
    expect(submit).toHaveBeenCalledTimes(1)
    // Coming back to the page (browser back button) allows trying again.
    resetBookingStart()
    expect(startBookingGuarded(good, true)).toBe('started')
    expect(submit).toHaveBeenCalledTimes(2)
    submit.mockRestore()
    resetBookingStart()
  })

  it('lets the server choose the final page: the form posts to the entry route and does not hardcode a destination', () => {
    const form = buildHandoffForm(movieInfoBookingRoute('9999001580'), 'bookingInit', toBookingInitFields(good as BookingSelection))
    expect(form.getAttribute('action')).toBe('/movie-information/date-time-quantity/m/9999001580/NowShowing')
    expect([...form.querySelectorAll('input')].some((input) => input.name.toLowerCase().includes('redirect'))).toBe(false)
  })
})

describe('integration flag default', () => {
  it('is off unless VITE_MVC_BOOKING_HANDOFF is exactly "true"', async () => {
    const { env } = await import('@/config/env')
    expect(env.mvcBookingHandoff).toBe(false)
    const good = toLegacySelection({ session: showtime, movieId: '9999001580', date: '2026-12-21', quantity: '2' })
    expect(startBookingGuarded(good)).toBe('disabled')
  })
})
