import { useState } from 'react'
import banner from '@/assets/design/services-banner.jpg'
import { Page } from '@/components/layout/Page'
import { Badge, Button, PageBanner, Panel, SelectField, TextArea, TextField } from '@/components/ui'
import { occasions } from '@/content/copy'
import { useEnquiry } from './useEnquiry'
import styles from './Content.module.css'

export default function ServicesPage() {
  const [type, setType] = useState<string>(occasions[0].serviceTitle)
  // The old site has no separate enquiry service, so this goes through its contact endpoint (saved and e-mailed to the cinema).
  const { values, errors, set, submit, busy, captcha, alert } = useEnquiry((form) => ({
    ...form,
    subject: `Service Enquiry - ${type}`,
    message: form.message.trim() ? `Enquiry type: ${type}\n${form.message.trim()}` : '',
  }))
  const enquire = (next: string) => {
    setType(next)
    document.getElementById('enquiry')?.scrollIntoView({ block: 'start' })
  }

  return (
    <Page title="Services" bare>
      <PageBanner
        image={banner}
        eyebrow="Private auditoriums & events"
        title="Make Every Occasion Special"
        aside={<Button onClick={() => enquire(type)}>Book an Event</Button>}
      >
        Tailored auditorium bookings for Private Screenings, Corporate Events, School Bookings, and Birthday Parties.
      </PageBanner>
      <ul className={styles.cards}>
        {occasions.map((item) => (
          <li key={item.serviceTitle} className={styles[item.tone]}>
            <img src={item.serviceImage} alt="" loading="lazy" />
            <div>
              <Badge tone="warning">{item.group}</Badge>
              <h2>{item.serviceTitle}</h2>
              <p>{item.text}</p>
              <Button variant="secondary" onClick={() => enquire(item.serviceTitle)}>
                Enquire Now
              </Button>
            </div>
          </li>
        ))}
      </ul>
      <Panel id="enquiry" edge="gold">
        <h2>Service Enquiry Form</h2>
        <form onSubmit={submit} className={styles.form} noValidate>
          <TextField label="Full Name" required autoComplete="name" value={values.name} error={errors.name} onChange={(e) => set('name')(e.target.value)} />
          <TextField label="Email Address" type="email" required autoComplete="email" value={values.email} error={errors.email} onChange={(e) => set('email')(e.target.value)} />
          <TextField label="Phone Number" type="tel" inputMode="numeric" required autoComplete="tel" value={values.mobile} error={errors.mobile} onChange={(e) => set('mobile')(e.target.value)} />
          <SelectField
            label="Enquiry Type"
            value={type}
            onChange={(e) => setType(e.target.value)}
            options={occasions.map((item) => ({ value: item.serviceTitle, label: item.serviceTitle }))}
          />
          <div className={styles.full}>
            <TextArea label="Event Details" required placeholder="Event details, preferred date, and estimated guests..." value={values.message} onChange={(e) => set('message')(e.target.value)} />
            {errors.message && <p className={styles.fieldError}>{errors.message}</p>}
          </div>
          <div className={styles.full}>{captcha}</div>
          {alert && <div className={styles.full}>{alert}</div>}
          <Button type="submit" loading={busy}>
            {busy ? 'Sending…' : 'Submit Enquiry'}
          </Button>
        </form>
      </Panel>
    </Page>
  )
}
