import { describe, expect, it } from 'vitest'
import { parseTopTenHtml } from './topTen'

const item = (n: string, title: string) => `<li><section class="ustop10-movies-list"><h2><span class="nos">${n} </span> ${title} <span class="lang">(English)</span></h2>
<section><img src="images/imdb/tt1.jpg"><section class="ustop10-movies-list-desc"><h3><span class="pg">PG-13</span></h3><p><strong>120 min  |  Action, Adventure</strong></p></section></section></section></li>`

describe('top ten page', () => {
  it('reads ranked films', () => {
    const chart = parseTopTenHtml(`<section class="ustop10-movies"><ul>${item('02', 'Two')}${item('01', 'One')}</ul></section>`)
    expect(chart?.movies.map((m) => [m.rank, m.title, m.genre])).toEqual([[1, 'One (English)', 'Action'], [2, 'Two (English)', 'Action']])
    expect(chart?.movies[0]?.posterUrl).toBe('/images/imdb/tt1.jpg')
  })
  it('is empty when the server has no data', () => {
    expect(parseTopTenHtml('<section class="ustop10-movies"><h1> No Data Found</h1></section>')).toBeNull()
  })
})

describe('chart file from scripts/build-top10.mjs', () => {
  it('maps the file, in rank order, and ignores a file without films', async () => {
    const { parseChartFile, loadChartFile } = await import('./topTen')
    const chart = parseChartFile({ week: 'Dec 18-20', updatedAt: '2026-12-22T10:00:00Z', movies: [{ rank: 2, title: 'B', genre: '', posterUrl: 'p2', gross: '$2' }, { rank: 1, title: 'A', genre: 'Action', posterUrl: 'p1', gross: '$1' }] })
    expect(chart?.movies.map((m) => [m.rank, m.title, m.genre, m.playing])).toEqual([[1, 'A', 'Action', false], [2, 'B', 'Movie', false]])
    expect(chart?.week).toBe('Weekend Dec 18-20')
    expect(parseChartFile({ movies: [] })).toBeNull()
    expect(parseChartFile(null)).toBeNull()
    const html = (async () => new Response('<html></html>', { headers: { 'content-type': 'text/html' } })) as unknown as typeof fetch
    expect(await loadChartFile({ fetcher: html })).toBeNull()
  })
})
