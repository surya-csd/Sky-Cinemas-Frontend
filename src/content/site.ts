import type { SiteContent } from '@/api/types'

/*
 * Static site text, copied from the old website's layout markup (Views/Shared/_LayoutCommon.cshtml and
 * _LayoutHome.cshtml). The live services have no operation for it, so it lives here rather than in a backend.
 */
export const siteContent: SiteContent = {
  name: 'SKY Cinemas',
  phone: '222 87 999',
  email: 'info@skycinemaskw.com',
  address: 'Dalal Complex, Salem AlMubarak St, Salmiya',
  instagramUrl: 'https://www.instagram.com/skycinemaskw/',
  facebookUrl: 'https://www.facebook.com/skycinemaskuwait/',
  appStoreUrl: 'https://itunes.apple.com/in/app/sky-cinemas-kuwait/id1067555320?mt=8',
  googlePlayUrl: 'https://play.google.com/store/apps/details?id=com.skycinemaskw.skycinemas',
}

/** The single cinema's venue text, used wherever a screen names the cinema. */
export const venue = {
  name: 'SKY Cinemas, Dalal Complex, Salmiya',
  title: 'SKY Cinemas — Dalal Complex, Salmiya',
  street: 'Salem Al Mubarak St, Salmiya',
  eyebrow: 'SKY Cinemas • Dalal Complex',
}
