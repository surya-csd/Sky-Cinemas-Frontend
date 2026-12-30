import { Page } from '@/components/layout/Page'
import { TopTenView } from './TopTenView'
import { useChart } from './useChart'

export default function TopTenPage() {
  const chart = useChart()
  return (
    <Page title="Top 10 U.S. Movies" bare>
      <TopTenView chart={chart} />
    </Page>
  )
}
