import { ProfileAvatar } from '@/components/layout/ProfileAvatar'
import type { ReactNode } from 'react'
import { FocusHeader } from '@/components/layout/FocusHeader'
import { LanguageButton } from '@/components/layout/Header'
import { Page } from '@/components/layout/Page'
import { Alert, ButtonLink, Spinner, Stepper } from '@/components/ui'
import { paths } from '@/config/routes'

interface Props {
  title: string
  back: { to: string; label: string }
  steps?: readonly string[]
  current?: number
  right?: ReactNode
  /** True when the visitor has made choices that going Home would discard. */
  hasProgress?: boolean
  children: ReactNode
}

export function BookingFrame({ title, back, steps, current = 0, right, hasProgress = false, children }: Props) {
  return (
    <>
      <FocusHeader
        back={back}
        center={steps && <Stepper steps={steps} current={current} />} right={
          right ?? (
            <>
              <LanguageButton />
              <ProfileAvatar signedOut="hide" />
            </>
          )
        }
        confirmLeave={hasProgress ? 'Your selected seats will not be kept if you go Home.' : undefined}
      />
      <Page title={title} bare>
        {children}
      </Page>
    </>
  )
}

/** Shown when the address no longer points at a screening. */
export function MissingBooking({ isPending }: { isPending: boolean }) {
  return (
    <BookingFrame title="Booking" back={{ to: paths.showtimes, label: 'Showtimes' }}>
      {isPending ? (
        <Spinner label="Loading your screening" />
      ) : (
        <>
          <h1>Screening not found</h1>
          <Alert tone="warning">Choose a movie and showtime to start a booking.</Alert>
          <ButtonLink to={paths.showtimes}>View showtimes</ButtonLink>
        </>
      )}
    </BookingFrame>
  )
}
