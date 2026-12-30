import { ArrowLeft, Film, Home, RefreshCw, TriangleAlert } from 'lucide-react'
import { useEffect } from 'react'
import { isRouteErrorResponse, Link, useNavigate, useRouteError } from 'react-router'
import { Page } from '@/components/layout/Page'
import { Button, ButtonLink } from '@/components/ui'
import { paths } from '@/config/routes'
import styles from './ErrorPages.module.css'

/** A screen that is no longer in the deployed build: the visitor kept a tab open across an upload. A reload fetches the new files. */
const staleBuild = /dynamically imported module|importing a module script failed|loading chunk|loading css chunk|unable to preload/i
const reloadKey = 'sky:stale-build-reload'

function isStaleBuildError(error: unknown): boolean {
  return error instanceof Error && staleBuild.test(`${error.name} ${error.message}`)
}

const quickLinks = [
  { to: paths.nowShowing, label: 'Now Showing' },
  { to: paths.comingSoon, label: 'Coming Soon' },
  { to: paths.showtimes, label: 'Showtimes' },
  { to: paths.movieCard, label: 'Movie Card' },
  { to: paths.contact, label: 'Contact Us' },
]

/** The 404: a projection-room scene. Everything animated is decoration (aria-hidden) and stops for reduced motion. */
export function NotFoundPage() {
  const navigate = useNavigate()
  return (
    <Page title="Page not found" bare size="default">
      <section className={styles.stage} aria-labelledby="nf-title">
        <div className={styles.beam} aria-hidden="true" />
        <span className={styles.star} aria-hidden="true" />
        <span className={styles.star} aria-hidden="true" />
        <span className={styles.star} aria-hidden="true" />
        <span className={styles.star} aria-hidden="true" />
        <div className={styles.screen}>
          <p className={styles.code} aria-hidden="true">
            <span>4</span>
            <span className={styles.reel}>
              <i />
            </span>
            <span>4</span>
          </p>
          <p className={styles.reelLabel} aria-hidden="true">
            Reel not found
          </p>
          <h1 id="nf-title">Scene not found</h1>
          <p className={styles.text}>This page left the screening, or the address was mistyped. Pick where to go next and we will roll the film.</p>
          <div className={styles.actions}>
            <ButtonLink to={paths.home}>
              <Home size={16} aria-hidden="true" /> Back to home
            </ButtonLink>
            <ButtonLink variant="secondary" to={paths.movies}>
              <Film size={16} aria-hidden="true" /> Browse movies
            </ButtonLink>
            <Button variant="ghost" onClick={() => void navigate(-1)}>
              <ArrowLeft size={16} aria-hidden="true" /> Go back
            </Button>
          </div>
        </div>
        <div className={styles.ticket} aria-hidden="true">
          <span>ADMIT ONE</span>
          <strong>ROW 4 · SEAT 04</strong>
          <span>This page does not exist</span>
        </div>
        <nav className={styles.links} aria-label="Popular pages">
          {quickLinks.map((link) => (
            <Link key={link.to} to={link.to}>
              {link.label}
            </Link>
          ))}
        </nav>
      </section>
    </Page>
  )
}

function describe(error: unknown): { title: string; text: string; stale: boolean } {
  if (isStaleBuildError(error)) {
    return { title: 'SKY Cinemas was just updated', text: 'Please reload this page to get the latest version.', stale: true }
  }
  if (isRouteErrorResponse(error) && error.status === 404) {
    return { title: 'Scene not found', text: 'The page you are looking for does not exist or has moved.', stale: false }
  }
  return { title: 'Something went wrong', text: 'This page could not be displayed. Please try again, or go back to the home page.', stale: false }
}

/** Shown inside the site layout when one screen fails to load or render. */
export function RouteErrorPage() {
  const error = useRouteError()
  // Logged for developers; visitors never see error details.
  console.error(error)
  const { title, text, stale } = describe(error)

  useEffect(() => {
    if (!stale) return
    // One automatic reload per half minute, so a genuinely broken file cannot cause a reload loop.
    try {
      const last = Number(sessionStorage.getItem(reloadKey) ?? 0)
      if (Date.now() - last > 30_000) {
        sessionStorage.setItem(reloadKey, String(Date.now()))
        window.location.reload()
      }
    } catch {
      /* storage blocked: the visitor can press Reload */
    }
  }, [stale])

  return (
    <section role="alert" className={styles.card}>
      <span className={styles.icon}>
        <TriangleAlert size={28} aria-hidden="true" />
      </span>
      <h1>{title}</h1>
      <p className={styles.text}>{text}</p>
      <div className={styles.actions}>
        <Button onClick={() => window.location.reload()}>
          <RefreshCw size={16} aria-hidden="true" /> {stale ? 'Reload' : 'Try again'}
        </Button>
        <ButtonLink variant="secondary" to={paths.home}>
          <Home size={16} aria-hidden="true" /> Back to home
        </ButtonLink>
      </div>
    </section>
  )
}
