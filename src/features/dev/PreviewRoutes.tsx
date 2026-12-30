import { LivePaymentView } from '@/features/booking/LivePaymentView'
import { maxSeats } from '@/config/booking'
/* Development only: shows screens that need data the system cannot supply yet, filled with design samples. */
import { useState, type ReactNode } from 'react'
import { Link, Route, Routes, useLocation } from 'react-router'
import { Page } from '@/components/layout/Page'
import { FocusHeader } from '@/components/layout/FocusHeader'
import { Alert, Panel, Stepper } from '@/components/ui'
import { paths } from '@/config/routes'
import { BookingsView } from '@/features/account/BookingsView'
import { MyCardView } from '@/features/account/MyCardView'
import { PasswordPanel } from '@/features/account/PasswordPanel'
import { AccountShell } from '@/features/account/AccountShell'
import { ProfileView } from '@/features/account/ProfileView'
import { BookingFrame } from '@/features/booking/BookingFrame'
import { shortSteps } from '@/features/booking/steps'
import type { Category } from '@/features/booking/CategoryPicker'
import { ConfirmationView } from '@/features/booking/ConfirmationView'
import { PaymentView } from '@/features/booking/PaymentView'
import { SeatsView } from '@/features/booking/SeatsView'
import { SummaryView } from '@/features/booking/SummaryView'
import HomePage from '@/features/home/HomePage'
import { TopTenView } from '@/features/movies/TopTenView'
import { SelectShowtimeView } from '@/features/showtimes/SelectShowtimeView'
import { MovieRow, ShowtimesView, type Format } from '@/features/showtimes/ShowtimesView'
import * as sample from './previewData'
import styles from './Preview.module.css'

const base = paths.preview
const screens = [
  ['home', 'Home with Top 10 cards'],
  ['showtimes', 'Movie Showtimes'],
  ['select', 'Select Showtime'],
  ['select-vip', 'VIP Showtime Selection'],
  ['seats', 'Seat Selection'],
  ['seats-vip', 'VIP Seat Selection'],
  ['summary', 'Summary & Checkout'],
  ['summary-vip', 'VIP Summary'],
  ['payment', 'Payment'],
  ['payment-vip', 'VIP Payment'],
  ['confirmation', 'Booking Confirmation'],
  ['confirmation-vip', 'VIP Confirmation'],
  ['top10', 'Top 10'],
  ['profile', 'Edit Profile'],
  ['bookings', 'Booking History'],
  ['movie-card', 'My SKY Movie Card'],
  ['password', 'Forgot & Change Password'],
] as const

function Showtimes() {
  const [state, setState] = useState({ format: 'all' as Format, cat: 'general' as Category, date: sample.schedule.date })
  return (
    <>
      <FocusHeader back={{ to: base, label: 'Previews' }} center={<Stepper steps={shortSteps} current={0} />} />
      <Page title="Movie Showtimes" bare>
        <ShowtimesView
          schedule={{ ...sample.schedule, date: state.date }}
          format={state.format}
          onFilter={(key, value) => setState((s) => ({ ...s, [key]: value }))}
          renderRow={(row) => (
            <MovieRow key={row.movie.id} {...row} detail={{ ...sample.detail, movie: row.movie }} date={state.date ?? ''} />
          )}
        />
      </Page>
    </>
  )
}

function Select({ vip }: { vip: boolean }) {
  const [sessionId, setSessionId] = useState(vip ? 'v2015' : 's1630')
  const [category, setCategory] = useState<Category>('general')
  return (
    <BookingFrame title="Select Showtime" back={{ to: base, label: 'Previews' }} steps={shortSteps}>
      <SelectShowtimeView
        detail={sample.detail}
        schedule={sample.schedule}
        selected={sample.sessions.find((s) => s.sessionId === sessionId)}
        category={category}
        prices={{ standard: 3.5, vip: 7 }}
        onFilter={(key, value) => {
          if (key === 'session') setSessionId(value)
          if (key === 'cat') setCategory(value as Category)
        }}
        seatsHref={() => `${base}/seats${vip ? '-vip' : ''}`}
      />
    </BookingFrame>
  )
}

function Seats({ vip }: { vip: boolean }) {
  const [selected, setSelected] = useState(sample.defaultSeats(vip))
  return (
    <SeatsView
      context={sample.context(vip)}
      plan={sample.seatPlan(vip)}
      quantity={maxSeats}
      selected={selected}
      onSelect={setSelected}
      back={`${base}/select${vip ? '-vip' : ''}`}
      next={`${base}/summary${vip ? '-vip' : ''}`}
    />
  )
}

const amount = (vip: boolean) => (vip ? 14 : 7)

function LivePay({ busy }: { busy: 'paying' | 'cancelling' | null }) {
  return (
    <LivePaymentView
      context={sample.context(false)}
      state={{
        kind: 'ready',
        payment: {
          movie: 'KING - HINDI', rating: 'R15', posterUrl: '', date: '28 Dec 2026', time: '8:30 PM', category: 'Bachelor', quantity: '1', seats: 'D1',
          amount: '3.50', food: [], foodTotal: '', grandTotal: '3.50', secondsLeft: 288, methods: { knet: true, credit: true, prepaid: false }, walletOnly: false, hasWallet: false,
        },
      }}
      secondsLeft={288}
      busy={busy}
      notice={null}
      back={`${base}/summary`}
      home={base}
      onPay={() => undefined}
      onCancel={() => undefined}
    />
  )
}

function Payment({ vip }: { vip: boolean }) {
  const [status, setStatus] = useState<'default' | 'error' | 'processing'>('default')
  const suffix = vip ? '-vip' : ''
  return (
    <PaymentView
      context={sample.context(vip)}
      seats={sample.defaultSeats(vip)}
      amount={amount(vip) + 0.5}
      status={status}
      onStatus={setStatus}
      back={`${base}/summary${suffix}`}
      next={`${base}/confirmation${suffix}`}
    />
  )
}

const summary = (vip: boolean) => (
  <SummaryView
    context={sample.context(vip)}
    seats={sample.defaultSeats(vip)}
    price={{ seats: amount(vip), fee: 0.5 }}
    back={`${base}/seats${vip ? '-vip' : ''}`}
    next={`${base}/payment${vip ? '-vip' : ''}`}
  />
)

const confirmation = (vip: boolean) => (
  <ConfirmationView
    booking={{
      reference: vip ? 'SKY-2026-8420' : 'SKY-2026-8419',
      context: sample.context(vip),
      seats: sample.defaultSeats(vip),
      amount: amount(vip) + 0.5,
    }}
  />
)

function Index() {
  return (
    <Page title="Design preview" description="Screens filled with sample values from the Figma design. Development only.">
      <Panel edge="violet">
        <ul>
          {screens.map(([path, label]) => (
            <li key={path}>
              <Link to={`${base}/${path}`}>{label}</Link>
            </li>
          ))}
        </ul>
      </Panel>
    </Page>
  )
}

export default function PreviewRoutes() {
  const { pathname } = useLocation()
  const views: Record<string, ReactNode> = {
    home: <HomePage leaders={sample.chart.movies} />,
    showtimes: <Showtimes />,
    select: <Select vip={false} />,
    'select-vip': <Select vip />,
    seats: <Seats vip={false} />,
    'seats-vip': <Seats vip />,
    summary: summary(false),
    'summary-vip': summary(true),
    payment: <Payment vip={false} />,
    'payment-vip': <Payment vip />,
    'payment-live': <LivePay busy={null} />,
    'payment-live-busy': <LivePay busy="paying" />,
    confirmation: confirmation(false),
    'confirmation-vip': confirmation(true),
    top10: (
      <>
        <FocusHeader back={{ to: base, label: 'Previews' }} />
        <Page title="Top 10" bare>
          <TopTenView chart={sample.chart} />
        </Page>
      </>
    ),
    profile: <ProfileView name={sample.profile.name} profile={sample.profile} />,
    bookings: <BookingsView name={sample.profile.name} bookings={sample.bookings} />,
    'movie-card': <MyCardView name={sample.profile.name} card={sample.card} />,
    password: (
      <AccountShell title="Change Password" name={sample.profile.name}>
        <PasswordPanel initial="forgot" />
      </AccountShell>
    ),
  }

  return (
    <>
      {pathname !== base && (
        <div className={styles.notice}>
          <Alert tone="warning">
            Design preview — sample data, not real listings or bookings. <Link to={base}>All previews</Link>
          </Alert>
        </div>
      )}
      {pathname === base && <FocusHeader />}
      <Routes>
        <Route index element={<Index />} />
        {Object.entries(views).map(([path, view]) => (
          <Route key={path} path={path} element={<div key={path}>{view}</div>} />
        ))}
      </Routes>
    </>
  )
}
