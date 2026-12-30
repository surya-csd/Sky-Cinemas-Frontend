import { Crown } from 'lucide-react'
import { useState } from 'react'
import { comingSoonQuery, nowShowingQuery, vipQuery } from '@/api/queries'
import { ButtonLink, EmptyState, Tabs } from '@/components/ui'
import { paths } from '@/config/routes'
import { MovieCollection } from '@/features/movies/MovieCollection'
import styles from './HomePage.module.css'

const tabs = {
  now: { label: 'Now Showing', query: nowShowingQuery, empty: 'No movies are showing right now', text: "Discover what's playing on the big screen at SKY Cinemas." },
  vip: { label: 'VIP', query: vipQuery, empty: 'No VIP shows are scheduled', text: 'Movies with shows in the VIP auditorium.' },
  soon: { label: 'Coming Soon', query: comingSoonQuery, empty: 'No upcoming movies announced', text: 'Arriving soon at SKY Cinemas.' },
} as const

type Tab = keyof typeof tabs

/** The cinema service cannot say which shows are in the VIP auditorium, so this is shown instead of an error. */
const vipUnavailable = (
  <EmptyState title="VIP shows are not listed online yet">
    <p>We cannot show the VIP auditorium shows here right now. You can still see every show on the showtimes page.</p>
    <ButtonLink to={paths.showtimes}>View all showtimes</ButtonLink>
  </EmptyState>
)

export function MovieTabs() {
  const [tab, setTab] = useState<Tab>('now')

  return (
    <Tabs
      label="Movies"
      value={tab}
      onChange={setTab}
      options={Object.entries(tabs).map(([value, { label }]) => ({
        value: value as Tab,
        label,
        ...(value === 'vip' && { special: true, icon: <Crown size={14} aria-hidden="true" /> }),
      }))}
    >
      <div className={styles.sectionHead}>
        <h2>{tabs[tab].label}</h2>
        <p>{tabs[tab].text}</p>
      </div>
      <MovieCollection
        key={tab}
        query={tabs[tab].query}
        emptyTitle={tabs[tab].empty}
        upcoming={tab === 'soon'}
        vip={tab === 'vip'}
        unavailable={tab === 'vip' ? vipUnavailable : undefined}
      />
    </Tabs>
  )
}
