import { useQuery } from '@tanstack/react-query'
import { Phone } from 'lucide-react'
import { Suspense } from 'react'
import { Outlet, ScrollRestoration, useMatches } from 'react-router'
import { siteQuery } from '@/api/queries'
import { SocialLinks, Spinner } from '@/components/ui'
import { brand } from '@/content/copy'
import styles from './AppLayout.module.css'
import { Atmosphere } from './Atmosphere'
import { Footer } from './Footer'
import { Header } from './Header'

export interface RouteChrome {
  /** The screen renders its own FocusHeader. */
  focus?: boolean
  /** Homepage extras: announcement bar and full footer. */
  home?: boolean
}

function Announcement() {
  const { data: site } = useQuery(siteQuery)
  return (
    <div className={styles.announcement}>
      <span>{brand.announcement}</span>
      <div className={styles.announceEnd}>
        {site && (
          <a href={`tel:${site.phone.replace(/\s/g, '')}`}>
            <Phone size={14} aria-hidden="true" /> {site.phone}
          </a>
        )}
        <span className={styles.connect}>Connect with us</span>
        <SocialLinks className={styles.announceSocial} />
      </div>
    </div>
  )
}

export function AppLayout() {
  const chrome: RouteChrome = Object.assign({}, ...useMatches().map((match) => match.handle))

  return (
    <div className={styles.shell}>
      <Atmosphere />
      <a href="#main" className={styles.skip}>
        Skip to content
      </a>
      {chrome.home && <Announcement />}
      {!chrome.focus && <Header />}
      <div id="main" className={styles.main}>
        <Suspense fallback={<Spinner size="page" label="Loading" hint="Getting your page ready" />}>
          <Outlet />
        </Suspense>
      </div>
      <Footer full={chrome.home} />
      {/* Keyed by path: filter and date changes only rewrite the query string and must not scroll the page. */}
      <ScrollRestoration getKey={(location) => location.pathname} />
    </div>
  )
}
