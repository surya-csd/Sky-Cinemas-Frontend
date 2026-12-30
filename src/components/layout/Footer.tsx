import { useQuery } from '@tanstack/react-query'
import { Apple, Mail, MapPin, Phone, Play } from 'lucide-react'
import { Link } from 'react-router'
import { siteQuery } from '@/api/queries'
import logo from '@/assets/sky-logo.png'
import { Button, SocialLinks, useToast } from '@/components/ui'
import { footerColumns } from '@/config/navigation'
import { paths } from '@/config/routes'
import { brand } from '@/content/copy'
import { Container } from './Container'
import styles from './Footer.module.css'

const year = new Date().getFullYear()

function Bar() {
  return (
    <div className={styles.bar}>
      <img src={logo} alt="" className={styles.barLogo} />
      <span>© COPYRIGHT SKY CINEMAS {year}. ALL RIGHTS RESERVED</span>
      <span className={styles.spacer} />
      <SocialLinks />
      <span className={styles.credit}>
        <span className={styles.creditLabel}>Design and development by</span>
        <a href={brand.developerUrl} target="_blank" rel="noopener noreferrer" className={styles.developer}>
          <img src={brand.developerLogo} alt={brand.developerLogoAlt} className={styles.developerLogo} width="300" height="260" loading="lazy" />
          <strong className={styles.gold}>{brand.developer}</strong>
        </a>
      </span>
      <Link to={paths.terms}>Terms and Conditions</Link>
      <Link to={paths.privacy}>Privacy Policy</Link>
    </div>
  )
}

function FullFooter() {
  const notify = useToast()
  const { data: site } = useQuery(siteQuery)
  const stores = [
    { label: 'App Store', note: 'Download on the', href: site?.appStoreUrl, Icon: Apple },
    { label: 'Google Play', note: 'Android app on', href: site?.googlePlayUrl, Icon: Play },
  ].filter((store) => store.href)

  return (
    <>
      <div className={styles.strip}>
        <Container size="wide" className={styles.stripGrid}>
          <form
            className={styles.news}
            onSubmit={(event) => {
              event.preventDefault()
              notify('Newsletter sign-up is not available yet.', 'warning')
            }}
          >
            <label htmlFor="newsletter">Sign up for our awesome news</label>
            <div className={styles.newsRow}>
              <input id="newsletter" type="email" required placeholder="Enter your e-mail" />
              <Button type="submit" aria-label="Subscribe">
                <Mail size={16} aria-hidden="true" />
              </Button>
            </div>
          </form>
          {stores.length > 0 && (
            <div className={styles.apps}>
              <strong>Download mobile apps</strong>
              <div className={styles.links}>
                {stores.map(({ Icon, ...store }) => (
                  <a key={store.label} href={store.href} target="_blank" rel="noreferrer" className={styles.store}>
                    <Icon size={18} aria-hidden="true" />
                    {store.label}
                  </a>
                ))}
              </div>
            </div>
          )}
        </Container>
      </div>

      <Container size="wide" className={styles.columns}>
        <div>
          <img src={logo} alt="SKY Cinemas" className={styles.brandLogo} />
          <p>{brand.summary}</p>
          <strong className={styles.gold}>{brand.tagline}</strong>
        </div>
        <nav aria-label="Footer" className={styles.navColumns}>
          {footerColumns.map((column) => (
            <div key={column.title}>
              <h3 className={styles.heading}>
                {column.title}
              </h3>
              <ul className={styles.list}>
                {column.items.map((item) => (
                  <li key={item.to}>
                    <Link to={item.to}>{item.label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        {site && (
          <address className={styles.address}>
            <h3 className={styles.heading}>
              Contact &amp; Location
            </h3>
            <span className={styles.line}>
              <MapPin size={16} aria-hidden="true" /> {site.address}, Kuwait
            </span>
            <a href={`tel:${site.phone.replace(/\s/g, '')}`} className={styles.line}>
              <Phone size={16} aria-hidden="true" /> {site.phone}
            </a>
            <a href={`mailto:${site.email}`} className={styles.line}>
              <Mail size={16} aria-hidden="true" /> {site.email}
            </a>
          </address>
        )}
      </Container>
    </>
  )
}

export function Footer({ full = false }: { full?: boolean }) {
  return (
    <footer className={styles.footer}>
      {full && <FullFooter />}
      <Container size="wide">
        <Bar />
      </Container>
    </footer>
  )
}
