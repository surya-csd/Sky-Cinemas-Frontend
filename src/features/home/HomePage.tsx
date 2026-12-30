import { useChart } from '@/features/movies/useChart'
import { Container } from '@/components/layout/Container'
import type { RankedMovie } from '@/features/movies/TopTenView'
import { QuickBooking } from '@/features/booking/QuickBooking'
import { Hero } from './Hero'
import styles from './HomePage.module.css'
import { MovieTabs } from './MovieTabs'
import { PopupBanner } from './Promotions'
import { Concessions, MovieCardSection, Occasions, TopTenTeaser, VipSection } from './Sections'

export default function HomePage({ leaders }: { leaders?: RankedMovie[] }) {
  const chart = useChart()
  // The Top 10 strip is shown only when there is a chart to show; without one the whole section is hidden.
  const ranked = leaders ?? chart?.movies
  return (
    <main>
      <title>SKY Cinemas</title>
      <h1 className="visually-hidden">SKY Cinemas</h1>
      <Hero />
      <Container className={styles.page}>
        <QuickBooking />
        <MovieTabs />
        {ranked && ranked.length > 0 && <TopTenTeaser leaders={ranked} sample={Boolean(leaders)} />}
        <VipSection />
        <MovieCardSection />
        <Occasions />
        <Concessions />
      </Container>
      <PopupBanner />
    </main>
  )
}
