import { useRef } from 'react'
import { Armchair, Baby, CalendarX2, ShieldCheck, Ticket, Wallet } from 'lucide-react'
import { Page } from '@/components/layout/Page'
import { ButtonLink, ScrollHint } from '@/components/ui'
import { paths } from '@/config/routes'
import { privacyStatement, termsClauses } from '@/content/legal'
import { LegalNav } from './LegalNav'
import styles from './Legal.module.css'

const icons = { collect: Ticket, uncollected: Wallet, cancel: CalendarX2, children: Baby, seats: Armchair }

export default function TermsPage() {
  const toc = useRef<HTMLOListElement>(null)
  return (
    <Page title="Terms & Conditions" bare size="wide">
      <header className={styles.hero}>
        <p className={styles.kicker}>Before you book</p>
        <h1>Terms &amp; Conditions</h1>
        <p className={styles.lead}>The simple rules that apply to every ticket bought at SKY Cinemas, online or at the box office.</p>
      </header>
      <div className={styles.layout}>
        <aside className={styles.side}>
          <LegalNav />
          <nav className={styles.toc} aria-label="On this page">
            <p className={styles.tocTitle}>On this page</p>
            <ScrollHint target={toc} className={styles.tocHint} />
            <ol ref={toc}>
              {termsClauses.map((clause, index) => (
                <li key={clause.key}>
                  <a href={`#clause-${clause.key}`}>
                    <span className={styles.tocNo}>{index + 1}</span>
                    {clause.heading}
                  </a>
                </li>
              ))}
              <li>
                <a href="#privacy">
                  <span className={styles.tocNo}>
                    <ShieldCheck size={12} aria-hidden="true" />
                  </span>
                  Privacy policy
                </a>
              </li>
            </ol>
          </nav>
        </aside>
        <div className={styles.content}>
          <ol className={styles.clauses}>
            {termsClauses.map((clause, index) => {
              const Icon = icons[clause.key]
              return (
                <li key={clause.key} id={`clause-${clause.key}`} className={styles.clause}>
                  <span className={styles.number}>{index + 1}</span>
                  <div className={styles.body}>
                    <h2>
                      <Icon size={18} aria-hidden="true" />
                      {clause.heading}
                    </h2>
                    <p>{clause.text}</p>
                  </div>
                </li>
              )
            })}
          </ol>
          <section id="privacy" className={styles.callout}>
            <span className={styles.shield}>
              <ShieldCheck size={22} aria-hidden="true" />
            </span>
            <div>
              <h2>Privacy policy</h2>
              <p>{privacyStatement}</p>
            </div>
            <ButtonLink variant="secondary" to={paths.privacy}>
              Read our Privacy Policy
            </ButtonLink>
          </section>
        </div>
      </div>
    </Page>
  )
}
