import { Alert } from '@/components/ui'
import { Page } from './Page'

/** Marks a module whose business UI is not built yet. Remove once every feature is delivered. */
export function PendingFeature({ title, pending }: { title: string; pending: string }) {
  return (
    <Page title={title}>
      <Alert tone="warning" title="Not built yet">
        {pending}
      </Alert>
    </Page>
  )
}
