import { useState } from 'react'
import { Page } from '@/components/layout/Page'
import {
  Alert,
  Badge,
  Button,
  Card,
  Checkbox,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  SelectField,
  Skeleton,
  Spinner,
  TextField,
  useToast,
} from '@/components/ui'

/** Development-only catalogue of the shared components, for checking theme changes. */
export default function StyleGuidePage() {
  const [open, setOpen] = useState(false)
  const notify = useToast()

  return (
    <Page title="UI components">
      <Card>
        <Button>Primary</Button> <Button variant="secondary">Secondary</Button> <Button variant="ghost">Ghost</Button>{' '}
        <Button loading>Saving</Button>
      </Card>
      <Card>
        <TextField label="Name" placeholder="Your name" />
        <TextField label="Email" error="Enter a valid email address." />
        <SelectField label="Cinema" options={[{ value: '1', label: 'SKY Cinemas' }]} />
        <Checkbox label="I accept the terms" />
      </Card>
      <Card>
        <Badge>Info</Badge> <Badge tone="success">Success</Badge> <Badge tone="warning">Warning</Badge>{' '}
        <Badge tone="danger">Danger</Badge>
        <Alert tone="success" title="Alert">
          Shared alert component.
        </Alert>
      </Card>
      <Card>
        <Button onClick={() => setOpen(true)}>Open dialog</Button>{' '}
        <Button variant="secondary" onClick={() => notify('Notification sent', 'success')}>
          Show notification
        </Button>
        <ConfirmDialog
          open={open}
          title="Confirm action"
          message="Shared dialog component."
          onConfirm={() => setOpen(false)}
          onCancel={() => setOpen(false)}
        />
      </Card>
      <Spinner />
      <Skeleton />
      <EmptyState title="Empty state" />
      <ErrorState message="Error state" />
    </Page>
  )
}
