import { useAuth } from '@/features/auth/useAuth'
import { ArrowRight, CircleCheck, Trophy } from 'lucide-react'
import type { PointerEvent } from 'react'
import { Link } from 'react-router'
import logo from '@/assets/sky-logo.png'
import bannerArt from '@/assets/design/top10-banner.jpg'
import vipLounge from '@/assets/design/vip-lounge.jpg'
import { ArrowLink, ButtonLink, Eyebrow, Panel, ScrollHint } from '@/components/ui'
import { cx } from '@/components/ui/cx'
import { paths } from '@/config/routes'
import { useQuery } from '@tanstack/react-query'
import { useRef } from 'react'
import { homeBannersQuery } from '@/api/queries'
import { occasions } from '@/content/copy'
import { Strip, type RankedMovie } from '@/features/movies/TopTenView'
import styles from './Sections.module.css'

/** `sample` is true only in the development preview, where the strip shows made-up films and says so. A real chart shows no note. */
export function TopTenTeaser({ leaders, sample = false }: { leaders?: RankedMovie[]; sample?: boolean }) {
  return (
    <section className={styles.ranking}>
    <div className={styles.topTen}>
      <img src={bannerArt} alt="" className={styles.art} />
      <div>
        <p className={styles.kicker}>This week at SKY</p>
        <h2>
          <Trophy size={22} aria-hidden="true" /> Top 10 U.S. Movies
        </h2>
        <p>A cinematic countdown featuring the top trending releases at SKY Cinemas Kuwait.</p>
        <ArrowLink to={paths.topTen} className={styles.topTenLink}>View Top 10 U.S. Movies</ArrowLink>
      </div>
    </div>
      {leaders && (
        <>
        {sample && <p className={styles.sampleNote}>Sample chart — shown in development only</p>}
        <Strip movies={leaders} />
      </>
      )}
    </section>
  )
}

export function VipSection() {
  return (
    <Panel tone="violet" className={cx(styles.split, styles.vip)}>
      <img src={vipLounge} alt="Reclining seats in the VIP auditorium" loading="lazy" className={styles.cover} />
      <div className={styles.copy}>
        <Eyebrow>SKY VIP Lounge</Eyebrow>
        <h2 className={styles.big}>Experience Cinema Differently</h2>
        <p>
          Step into an intimate auditorium crafted for unhurried comfort — featuring plush reclining leather seats,
          dedicated VIP lounge access, and Barco laser projection.
        </p>
        <ul className={styles.ticks}>
          <li>
            <CircleCheck size={15} aria-hidden="true" /> Full-recline luxury leather seating with personal side tables
          </li>
          <li>
            <CircleCheck size={15} aria-hidden="true" /> Priority ticket &amp; concession service
          </li>
        </ul>
        <div className={styles.actions}>
          <ButtonLink to={paths.vip}>Explore VIP</ButtonLink>
          <ButtonLink variant="secondary" to={`${paths.showtimes}?format=vip`}>
            Book VIP Seats
          </ButtonLink>
        </div>
      </div>
    </Panel>
  )
}

/** The Movie Card. On a pointer device it tilts in 3D towards the cursor, with a moving highlight. */
export function CardArt() {
  const tilt = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse') return
    const element = event.currentTarget
    const box = element.getBoundingClientRect()
    const x = (event.clientX - box.left) / box.width
    const y = (event.clientY - box.top) / box.height
    element.style.setProperty('--ry', `${(x - 0.5) * 24}deg`)
    element.style.setProperty('--rx', `${(0.5 - y) * 20}deg`)
    element.style.setProperty('--gx', `${x * 100}%`)
    element.style.setProperty('--gy', `${y * 100}%`)
  }
  const rest = (event: PointerEvent<HTMLDivElement>) => {
    for (const name of ['--rx', '--ry', '--gx', '--gy']) event.currentTarget.style.removeProperty(name)
  }
  return (
    <div className={styles.stage} onPointerMove={tilt} onPointerLeave={rest} aria-hidden="true">
    <div className={styles.card}>
      <span className={styles.cardChip} />
      <span className={styles.cardTag}>Official loyalty card</span>
      <strong className={styles.cardName}>Movie Card</strong>
      <img src={logo} alt="" />
      <span className={styles.cardNumber}>1234 7645 2341 9857</span>
      <span className={styles.cardShine} />
    </div>
    </div>
  )
}

export function MovieCardSection() {
  const { isAuthenticated } = useAuth()
  return (
    <Panel tone="warm" edge="none" className={styles.split}>
      <div className={styles.copy}>
        <Eyebrow>SKY Movie Card</Eyebrow>
        <h2 className={styles.big}>Your Cinema Experience, Rewarded</h2>
        <p>
          Register on our website to activate and use your SKY Movie Card for seamless ticket payments at SKY Cinemas
          Dalal Complex. For misplaced, stolen, or damaged cards, contact our Box Office immediately.
        </p>
        <div className={styles.actions}>
          {isAuthenticated ? (
            <ButtonLink to={paths.myCard}>Register / View Movie Card</ButtonLink>
          ) : (
            <ButtonLink to={paths.login}>Login / Signup to Register</ButtonLink>
          )}
          <Link to={paths.terms}>Terms &amp; Conditions</Link>
        </div>
      </div>
      <CardArt />
    </Panel>
  )
}

export function Occasions() {
  return (
    <section>
      <h2 className={styles.big}>Make Every Occasion Special</h2>
      <p>Tailored auditorium bookings for groups, schools, and private celebrations.</p>
      <ul className={styles.four}>
        {occasions.map((item) => (
          <li key={item.title} className={cx(styles.occasion, styles[item.tone])}>
            <img src={item.image} alt="" loading="lazy" />
            <div>
              <h3>{item.title}</h3>
              <p>{item.text}</p>
              <ButtonLink variant="secondary" to={paths.services}>
                Explore &amp; Enquire <ArrowRight size={14} aria-hidden="true" />
              </ButtonLink>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

export function Concessions() {
  // The side banners the admin panel manages for the home page (the old site's popcorn and hot-dog pictures).
  const { data } = useQuery(homeBannersQuery)
  const snacks = data?.side ?? []
  const row = useRef<HTMLUListElement>(null)
  // Nothing uploaded (or the home page is unreachable) means no section, never made-up items.
  if (snacks.length === 0) return null
  return (
    <Panel tone="violet" edge="violet">
      <Eyebrow>Cinema café &amp; concessions</Eyebrow>
      <h2 className={styles.big}>Fresh Cinema Snacks &amp; Treats</h2>
      <p>Freshly popped popcorn, snacks and chilled drinks, available at the Dalal Complex concession counter.</p>
      <ScrollHint target={row} />
      <ul ref={row} className={cx(styles.snacks, snacks.length > 4 && styles.scroll)} style={{ '--count': Math.min(snacks.length, 4) } as React.CSSProperties}>
        {snacks.map((snack, index) => (
          <li key={snack.imageUrl} className={styles.snack}>
            {snack.linkUrl ? (
              <a href={snack.linkUrl} target="_blank" rel="noreferrer">
                <img src={snack.imageUrl} alt={`Cinema snack ${index + 1}`} loading="lazy" />
              </a>
            ) : (
              <img src={snack.imageUrl} alt={`Cinema snack ${index + 1}`} loading="lazy" />
            )}
          </li>
        ))}
      </ul>
    </Panel>
  )
}
