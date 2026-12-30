import { describe, expect, it } from 'vitest'
import { fetchTrailerId, trailerIdFromHtml } from './trailer'

const page = '<embed src="https://www.youtube.com/v/Y1lOKNpWZb8" autostart=TRUE>'
const reply = (body: string, status = 200) => (async () => new Response(body, { status })) as unknown as typeof fetch

describe('trailer lookup from the legacy movie page', () => {
  it('reads the YouTube id', () => {
    expect(trailerIdFromHtml(page)).toBe('Y1lOKNpWZb8')
    expect(trailerIdFromHtml('<iframe src="https://www.youtube-nocookie.com/embed/abcdefghijk">')).toBe('abcdefghijk')
    expect(trailerIdFromHtml('<p>no video</p>')).toBeNull()
  })
  it('returns null on failure and never fetches for a malformed id', async () => {
    expect(await fetchTrailerId('9999001580', undefined, reply(page))).toBe('Y1lOKNpWZb8')
    expect(await fetchTrailerId('9999001580', undefined, reply('', 500))).toBeNull()
    expect(await fetchTrailerId('../x', undefined, (() => { throw new Error('should not fetch') }) as unknown as typeof fetch)).toBeNull()
  })
})
