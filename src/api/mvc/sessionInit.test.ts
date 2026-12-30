import { describe, expect, it, vi } from 'vitest'
import { toBookingInitFields, toLegacyExperience, type BookingSelection } from './bookingInit'
import { bookingCookieValues, hasBookingCookie, initMvcBookingSession, isBookingCookieFormat } from './sessionInit'

const standard: BookingSelection = { cinemaId: '0000000001', sessionId: '113289', experience: 'STANDARD', showDate: '2026-12-22', movieId: '9999001580', quantity: 2 }
const vip: BookingSelection = { ...standard, sessionId: '113291', experience: 'VIP' }
const category = { id: '0000000002', name: 'Bachelor' }

const redirect = () => ({ status: 0, type: 'opaqueredirect', url: '', redirected: false }) as unknown as Response
/** A valid-looking server cookie: Base64 of 48 bytes (six 3DES blocks). */
const cipher = (seed: string) => btoa(seed.padEnd(48, '.'))
const entryCookie = cipher('entry')
const categoryCookie = cipher('category')

/** A fake browser cookie jar and a fake server. `writes` is what each POST, in order, makes the server set. All fetches are mocked. */
function setup(options: { initial?: string | null; writes?: (string | null)[]; answer?: (call: number) => Response; clearable?: boolean } = {}) {
  const jar = { value: options.initial ?? (null as string | null) }
  const writes = [...(options.writes ?? [entryCookie, categoryCookie])]
  const calls: { url: string; init: RequestInit; body: URLSearchParams }[] = []
  const fetcher = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {}, body: new URLSearchParams(String(init?.body)) })
    const next = writes.shift()
    if (next) jar.value = next
    return (options.answer ?? redirect)(calls.length)
  })
  return {
    calls,
    jar,
    fetcher: fetcher as unknown as typeof fetch,
    readCookies: () => (jar.value ? `ASP.NET_SessionId=zzz; ckBookingInfo=${jar.value}` : 'ASP.NET_SessionId=zzz'),
    clearBookingCookie: () => {
      if (options.clearable !== false) jar.value = null
    },
  }
}

describe('MVC booking session start', () => {
  it('Standard: entry POST, then category POST, with the verified legacy fields', async () => {
    const env = setup()
    expect(await initMvcBookingSession({ selection: standard, category }, env)).toEqual({ steps: ['entry', 'category'] })
    expect(env.calls.map((c) => [c.init.method, c.url])).toEqual([
      ['POST', '/movie-information/date-time-quantity/m/9999001580/NowShowing'],
      ['POST', '/book-now/select-category'],
    ])
    expect(Object.fromEntries(env.calls[0]!.body)).toEqual({
      strBookingCinema: '0000000001', strBookingExperience: 'STANDARD', strBookingSession: '113289', strBookingShowDate: '2026-12-22', strBookingShowTime: '', strBookingMovie: '9999001580', strBookingQty: '2',
    })
    expect(Object.fromEntries(env.calls[1]!.body)).toEqual({ strEdit: '2', strBookingCategory: '0000000002', strDisplayCategory: 'Bachelor' })
    for (const call of env.calls) expect(call.init).toMatchObject({ credentials: 'include', redirect: 'manual' })
  })

  it('VIP: entry POST only, posting exactly VIP, with no category POST', async () => {
    const env = setup()
    expect(await initMvcBookingSession({ selection: vip, category: null }, env)).toEqual({ steps: ['entry'] })
    expect(env.calls).toHaveLength(1)
    expect(env.calls[0]?.body.get('strBookingExperience')).toBe('VIP')
  })

  describe('cookie freshness', () => {
    it('removes an older booking cookie before posting, so the new cookie can only come from this POST', async () => {
      const env = setup({ initial: cipher('old booking') })
      await initMvcBookingSession({ selection: standard, category }, env)
      expect(env.calls).toHaveLength(2)
      expect(env.jar.value).toBe(categoryCookie)
    })

    it('sends nothing when an older cookie cannot be removed', async () => {
      const env = setup({ initial: cipher('old booking'), clearable: false })
      await expect(initMvcBookingSession({ selection: standard, category }, env)).rejects.toMatchObject({ code: 'stale_session' })
      expect(env.calls).toHaveLength(0)
    })

    it('fails when the entry POST left no cookie, and never posts the category', async () => {
      const env = setup({ writes: [] })
      await expect(initMvcBookingSession({ selection: standard, category }, env)).rejects.toMatchObject({ code: 'session_init' })
      expect(env.calls).toHaveLength(1)
    })

    it('fails when the cookie is not in the format the server writes', async () => {
      for (const bad of ['abc', 'not base64!!', btoa('x'.repeat(20)), btoa('x'.repeat(50))]) {
        const env = setup({ writes: [bad] })
        await expect(initMvcBookingSession({ selection: standard, category }, env)).rejects.toMatchObject({ code: 'session_init' })
        expect(env.calls).toHaveLength(1)
      }
    })

    it('fails when the category POST did not change the cookie, as when the server redirects it to /error/sessionfail', async () => {
      const env = setup({ writes: [entryCookie] })
      await expect(initMvcBookingSession({ selection: standard, category }, env)).rejects.toMatchObject({ code: 'session_init' })
      expect(env.calls).toHaveLength(2)
    })

    it('fails when the category POST left an invalid or no cookie', async () => {
      const bad = setup({ writes: [entryCookie, 'garbage'] })
      await expect(initMvcBookingSession({ selection: standard, category }, bad)).rejects.toMatchObject({ code: 'session_init' })
    })

    it('fails on two competing booking cookies', async () => {
      const env = setup()
      env.readCookies = () => `ckBookingInfo=${entryCookie}; ckBookingInfo=${cipher('other')}`
      env.clearBookingCookie = () => undefined
      await expect(initMvcBookingSession({ selection: standard, category }, env)).rejects.toMatchObject({ code: 'stale_session' })
    })

    it('reads and validates cookie text', () => {
      expect(bookingCookieValues('a=1; ckBookingInfo=xyz; b=2')).toEqual(['xyz'])
      expect(hasBookingCookie('ckBookingInfo=')).toBe(false)
      expect(hasBookingCookie('xckBookingInfo=1')).toBe(false)
      expect(isBookingCookieFormat(entryCookie)).toBe(true)
      expect(isBookingCookieFormat(encodeURIComponent(entryCookie))).toBe(true)
      expect(isBookingCookieFormat('')).toBe(false)
    })
  })

  describe('explicit failures', () => {
    it('fails when the entry answer is a page instead of a redirect', async () => {
      const env = setup({ answer: () => ({ status: 200, type: 'basic', url: 'https://x/', redirected: false }) as unknown as Response })
      await expect(initMvcBookingSession({ selection: standard, category }, env)).rejects.toMatchObject({ code: 'session_init' })
    })

    it.each([400, 404, 500])('fails on an HTTP %i from the entry POST, with no category POST', async (status) => {
      const env = setup({ answer: () => ({ status, type: 'basic', url: 'https://x/movie-information/x', redirected: false }) as unknown as Response })
      await expect(initMvcBookingSession({ selection: standard, category }, env)).rejects.toMatchObject({ code: 'mvc_error' })
      expect(env.calls).toHaveLength(1)
    })

    it('fails on an HTTP 500 from the category POST', async () => {
      const env = setup({ answer: (call) => (call === 1 ? redirect() : ({ status: 500, type: 'basic', url: 'https://x/book-now/select-category', redirected: false }) as unknown as Response) })
      await expect(initMvcBookingSession({ selection: standard, category }, env)).rejects.toMatchObject({ code: 'mvc_error' })
    })

    it('fails when a followed redirect lands on the session-failure page', async () => {
      const env = setup({ answer: () => ({ status: 200, type: 'basic', url: 'https://x/error/sessionfail', redirected: true }) as unknown as Response })
      await expect(initMvcBookingSession({ selection: standard, category }, env)).rejects.toMatchObject({ code: 'session_expired' })
    })

    it('reports a network failure', async () => {
      const env = setup()
      env.fetcher = vi.fn(async () => { throw new TypeError('Failed to fetch') }) as unknown as typeof fetch
      await expect(initMvcBookingSession({ selection: standard, category }, env)).rejects.toMatchObject({ code: 'network' })
    })

    it('sends nothing for an incomplete selection or a Standard booking without a category', async () => {
      const env = setup()
      await expect(initMvcBookingSession({ selection: { ...standard, sessionId: '' }, category }, env)).rejects.toMatchObject({ code: 'invalid_selection' })
      await expect(initMvcBookingSession({ selection: { ...standard, experience: null }, category }, env)).rejects.toMatchObject({ code: 'invalid_selection' })
      await expect(initMvcBookingSession({ selection: { ...standard, experience: 'VIIP' }, category }, env)).rejects.toMatchObject({ code: 'invalid_selection' })
      await expect(initMvcBookingSession({ selection: standard, category: null }, env)).rejects.toMatchObject({ code: 'invalid_category' })
      await expect(initMvcBookingSession({ selection: standard, category: { id: '0000000002', name: ' ' } }, env)).rejects.toMatchObject({ code: 'invalid_category' })
      expect(env.calls).toHaveLength(0)
    })
  })

  it('always posts strBookingShowTime empty: the legacy handler never reads it and the legacy form never fills it', () => {
    expect(toBookingInitFields(standard).strBookingShowTime).toBe('')
    expect(toBookingInitFields({ ...standard, strBookingShowTime: '8:00 PM' } as BookingSelection).strBookingShowTime).toBe('')
  })
})

describe('experience posted to the legacy entry form', () => {
  it('is exactly VIP for a VIP session, whichever VIP spelling the session layer accepted', () => {
    expect(toLegacyExperience({ experience: 'VIP', isVip: true })).toBe('VIP')
    expect(toLegacyExperience({ experience: 'VIIP', isVip: true })).toBe('VIP')
    expect(toLegacyExperience({ experience: 'VIP LOUNGE', isVip: true })).toBe('VIP')
    expect(toLegacyExperience({ experience: null, isVip: true })).toBe('VIP') // screen named VIP
    expect(toBookingInitFields({ ...vip, experience: toLegacyExperience({ experience: 'VIIP', isVip: true }) }).strBookingExperience).toBe('VIP')
  })
  it('is exactly STANDARD for a Standard session', () => {
    expect(toLegacyExperience({ experience: 'STANDARD', isVip: false })).toBe('STANDARD')
    expect(toLegacyExperience({ experience: 'standard', isVip: false })).toBe('STANDARD')
    expect(toBookingInitFields({ ...standard, experience: toLegacyExperience({ experience: ' standard ', isVip: false }) }).strBookingExperience).toBe('STANDARD')
  })
  it('is null, so nothing is posted, when the experience is unknown or contradictory', () => {
    expect(toLegacyExperience({ experience: null, isVip: false })).toBeNull()
    expect(toLegacyExperience({ experience: 'IMAX', isVip: false })).toBeNull()
    expect(toLegacyExperience({ experience: 'STANDARD', isVip: true })).toBeNull()
  })
})
