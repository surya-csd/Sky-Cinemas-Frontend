import { describe, expect, it } from 'vitest'
import { parseHomeBanners } from './banners'

const slide = (n: number, id: string) => `<li><img src="https://www.skycinemaskw.com//images/homebanners/main/banner${n}.jpg" class="img-responsive" />
<span class="overlay" onclick="javascript:window.location.href='/movie-information/some-film/${id}?c=y'"></span>
<a href="/movie-information/date-time-quantity/some-film/${id}/NowShowing" class="btn btn2 btn-booknow">BOOK NOW</a></li>`

describe('home banners', () => {
  it('ties each banner to the film the server linked it to, in the server\'s order', () => {
    const html = `<section class="sky-sliders"><ul class="slides">${slide(1, '9999001580')}${slide(2, '9999001579')}</ul></section>
      <ul class="add-banner"><li><figure><img src="/images/homebanners/side/banner2.jpg"/></figure></li></ul>`
    const banners = parseHomeBanners(html)
    expect(banners.hero.map((b) => [b.imageUrl, b.movieId])).toEqual([
      ['https://www.skycinemaskw.com/images/homebanners/main/banner1.jpg', '9999001580'],
      ['https://www.skycinemaskw.com/images/homebanners/main/banner2.jpg', '9999001579'],
    ])
    expect(banners.side).toHaveLength(1)
  })
  it('has no banners when the page lists none', () => {
    expect(parseHomeBanners('<html></html>').hero).toEqual([])
  })
})
