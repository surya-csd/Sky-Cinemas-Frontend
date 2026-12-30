import { ShieldCheck } from 'lucide-react'
import { Link } from 'react-router'
import { Page } from '@/components/layout/Page'
import { paths } from '@/config/routes'
import { privacyStatement } from '@/content/legal'
import { LegalNav } from './LegalNav'
import styles from './Legal.module.css'

export default function PrivacyPage() {
  return (
    <Page title="Privacy Policy" bare size="wide">
      <header className={styles.hero}>
        <p className={styles.kicker}>Your information</p>
        <h1>Privacy Policy</h1>
        <p className={styles.lead}>How SKY Cinemas treats the information you share with us.</p>
      </header>
      <div className={styles.layout}>
        <aside className={styles.side}>
          <LegalNav />
        </aside>
        <div className={styles.content}>
          <section className={styles.callout}>
            <span className={styles.shield}>
              <ShieldCheck size={22} aria-hidden="true" />
            </span>
            <div>
              <h2>Your privacy</h2>
              <p>{privacyStatement}</p>
              <p>
                Questions about your information? <Link to={paths.contact}>Contact us</Link>. You can also read our{' '}
                <Link to={paths.terms}>Terms &amp; Conditions</Link>.
              </p>
            </div>
          </section>
        </div>
      </div>
    </Page>
  )
}
