import { describe, expect, it } from 'vitest'
import { fetchMovieInfo, parseMovieInfo } from './movieInfo'

const page = `<section class="movie-show-list-desc">
<p class="mb5 movie-show-footer"><span>Director :</span> Jake  Kasdan.</p>
<p class="mb5 movie-show-footer"><span>Stars :</span> Dwayne Johnson,  Jack Black.</p>
<p class="mb15 movie-show-footer"><span>Synopsis :</span><br />This December, the heroes are reunited.

</p></section>`

describe('legacy film page details', () => {
  it('reads synopsis, director and stars', () => {
    expect(parseMovieInfo(page)).toEqual({
      synopsis: 'This December, the heroes are reunited.',
      directors: ['Jake Kasdan'],
      cast: ['Dwayne Johnson', 'Jack Black'],
    })
  })
  it('returns empty details for a page without them, and when the page cannot be read', async () => {
    expect(parseMovieInfo('<p>nothing</p>')).toEqual({ synopsis: null, directors: [], cast: [] })
    const failing = (() => Promise.reject(new Error('offline'))) as unknown as typeof fetch
    expect(await fetchMovieInfo('9999001580', undefined, failing)).toEqual({ synopsis: null, directors: [], cast: [] })
    expect(await fetchMovieInfo('not-an-id')).toEqual({ synopsis: null, directors: [], cast: [] })
  })
})
