import { useQuery } from '@tanstack/react-query'
import { Clock, Mail, Phone, Printer, Share2 } from 'lucide-react'
import { siteQuery } from '@/api/queries'
import front from '@/assets/design/sky-building.webp'
import { Page } from '@/components/layout/Page'
import { Button, Eyebrow, Panel, SocialLinks, TextArea, TextField } from '@/components/ui'
import { contact } from '@/content/copy'
import { useEnquiry } from './useEnquiry'
import styles from './Content.module.css'

export default function ContactPage() {
  const { data: site } = useQuery(siteQuery)
  const { values, errors, set, submit, busy, captcha, alert } = useEnquiry()

  return (
    <Page title="Contact Us" bare>
      <header className={styles.contactHead}>
        <Eyebrow>Box office &amp; guest care</Eyebrow>
        <h1>Contact Us</h1>
        <p className={styles.muted}>Reach our Salmiya cinema team for ticket support, Movie Card enquiries, or private bookings.</p>
      </header>
      <div className={styles.columns}>
        <Panel tone="cool" edge="gold" className={styles.detailsPanel}>
          <h2>Get in Touch</h2>
          <dl className={styles.details}>
            <dt>
              <Phone size={15} aria-hidden="true" /> Telephone
            </dt>
            <dd>{site ? <a href={`tel:${site.phone.replace(/\s/g, '')}`}>{site.phone}</a> : '—'}</dd>
            <dt>
              <Printer size={15} aria-hidden="true" /> Fax
            </dt>
            <dd>{contact.fax}</dd>
            <dt>
              <Mail size={15} aria-hidden="true" /> Email
            </dt>
            <dd>{site ? <a href={`mailto:${site.email}`}>{site.email}</a> : '—'}</dd>
            <dt>
              <Clock size={15} aria-hidden="true" /> Working Hours
            </dt>
            <dd>{contact.hours}</dd>
            <dt>
              <Share2 size={15} aria-hidden="true" /> Social Media
            </dt>
            <dd>
              <SocialLinks />
            </dd>
          </dl>
        </Panel>
        <Panel edge="gold" className={styles.formPanel}>
          <h2>Send a Message</h2>
          <form onSubmit={submit} className={styles.form} noValidate>
            <TextField label="Your Name" required autoComplete="name" value={values.name} error={errors.name} onChange={(e) => set('name')(e.target.value)} />
            <TextField label="Your Email" type="email" required autoComplete="email" value={values.email} error={errors.email} onChange={(e) => set('email')(e.target.value)} />
            <TextField label="Your Mobile" type="tel" inputMode="numeric" required autoComplete="tel" value={values.mobile} error={errors.mobile} onChange={(e) => set('mobile')(e.target.value)} />
            <TextField label="Subject" required value={values.subject} error={errors.subject} onChange={(e) => set('subject')(e.target.value)} />
            <div className={styles.full}>
              <TextArea label="How can we help?" required rows={4} value={values.message} onChange={(e) => set('message')(e.target.value)} />
              {errors.message && <p className={styles.fieldError}>{errors.message}</p>}
            </div>
            <div className={styles.full}>{captcha}</div>
            {alert && <div className={styles.full}>{alert}</div>}
            <Button type="submit" loading={busy}>
              {busy ? 'Sending…' : 'Send Message'}
            </Button>
          </form>
        </Panel>
      </div>
      <Panel edge="violet">
        <div className={styles.head}>
          <div>
            <h2>Location Map — Dalal Complex</h2>
            <p className={styles.muted}>Salem Al Mubarak Street, Salmiya, Kuwait</p>
          </div>
          <a href={contact.mapUrl} target="_blank" rel="noreferrer">
            Open in Google Maps
          </a>
        </div>
        <div className={styles.media}>
          <iframe
            className={styles.map}
            title="Map: SKY Cinemas, Dalal Complex"
            src={contact.mapEmbedUrl}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            allowFullScreen
          />
          <figure>
            <img src={front} alt="Dalal Complex building with the SKY Cinemas entrance" loading="lazy" />
            <figcaption>Dalal Complex</figcaption>
          </figure>
        </div>
      </Panel>
    </Page>
  )
}
