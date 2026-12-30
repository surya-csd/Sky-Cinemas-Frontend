import { describe, expect, it } from 'vitest'
import type { Showtime } from '@/api/types'
import { bookingEntryHref } from '@/features/booking/bookingEntry'
import { matchShowing } from '@/features/movies/useChart'
import { classifyShowtime } from './sessions'

const show = (over: Partial<Showtime> = {}): Showtime => ({
  sessionId: 's1',
  startsAt: '2026-12-28T20:30:00',
  screen: null,
  experience: null,
  seatsAvailable: null,
  ...over,
})

describe('classifyShowtime', () => {
  it('recognises VIP from the service data only', () => {
    expect(classifyShowtime(show({ experience: 'VIP' })).vip).toBe(true)
    expect(classifyShowtime(show({ screen: 'VIP' })).vip).toBe(true)
    expect(classifyShowtime(show({ experience: 'STANDARD' })).vip).toBe(false)
    expect(classifyShowtime(show()).kind).toBe('other')
  })

  it('treats Standard as its own class', () => {
    expect(classifyShowtime(show({ experience: 'STANDARD' }))).toMatchObject({ kind: 'standard', standard: true, vip: false })
  })

  it('marks shows from midnight up to the cutoff as Late Night, using the cinema local hour', () => {
    expect(classifyShowtime(show({ startsAt: '2026-12-29T00:15:00' })).lateNight).toBe(true)
    expect(classifyShowtime(show({ startsAt: '2026-12-29T05:59:00' })).lateNight).toBe(true)
    expect(classifyShowtime(show({ startsAt: '2026-12-28T06:00:00' })).lateNight).toBe(false)
    expect(classifyShowtime(show({ startsAt: '2026-12-28T23:30:00' })).lateNight).toBe(false)
  })

  it('does not assume VIP and Late Night exclude each other', () => {
    expect(classifyShowtime(show({ experience: 'VIP', startsAt: '2026-12-29T01:00:00' }))).toMatchObject({ vip: true, lateNight: true })
  })
})

describe('bookingEntryHref', () => {
  const ref = { sessionId: 's1', movieId: '42', date: '2026-12-28' }
  it('sends a VIP showtime straight to seat selection, keeping movie, date and session', () => {
    const href = bookingEntryHref(show({ experience: 'VIP' }), ref)
    expect(href).toContain('/seats')
    expect(href).toContain('movie=42')
    expect(href).toContain('date=2026-12-28')
    expect(href).toContain('s1')
    expect(href).not.toContain('cat=')
  })
  it('sends other showtimes (Late Night included) through the movie page booking section', () => {
    const href = bookingEntryHref(show({ startsAt: '2026-12-29T01:00:00' }), ref)
    expect(href).toMatch(/\/movies\/42.*session=s1.*#book$/)
  })
})

describe('matchShowing', () => {
  it('matches by normalised title and skips duplicate or id-less listings', () => {
    const matched = matchShowing(
      ['Dune: Part Three', 'Twice', 'No Id', 'Not Here'],
      [
        { id: '7', title: 'DUNE - Part Three' },
        { id: '1', title: 'Twice' },
        { id: '2', title: 'twice' },
        { id: '', title: 'No Id' },
      ],
    )
    expect(matched.get('Dune: Part Three')).toBe('7')
    expect(matched.has('Twice')).toBe(false)
    expect(matched.has('No Id')).toBe(false)
    expect(matched.has('Not Here')).toBe(false)
  })
})
