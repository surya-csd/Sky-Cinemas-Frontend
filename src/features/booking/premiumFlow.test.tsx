import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { Skeleton, SkeletonBanner, SkeletonCard, SkeletonPayment, SkeletonSeatMap, SkeletonSummary, Stepper } from '@/components/ui'
import { missingChoice } from '@/features/movies/bookingChoice'
import { SeatsView } from './SeatsView'
import { prices, standardLayout } from './seatLayout/__fixtures__/layouts'
import { parseSeatLayout } from './seatLayout/parse'
import { bookingSteps, step } from './steps'
import type { BookingContext } from './types'

const layout = parseSeatLayout(standardLayout, prices)
const context: BookingContext = { sessionId: 's1', movieId: 'm1', date: '2026-12-21', title: 'Film', posterUrl: '', rating: 'PG', meta: '', startsAt: '2026-12-21T18:00:00', screen: null, experience: null, isVip: false }

describe('booking progress stepper', () => {
  it('is the same four steps on every screen', () => {
    expect(bookingSteps).toEqual(['Movie', 'Seats', 'Payment', 'Confirmation'])
  })
  it.each([
    [step.movie],
    [step.seats],
    [step.payment],
    [step.confirmation],
  ])('marks step %i as current and the ones before it as completed', (current: number) => {
    render(<Stepper steps={bookingSteps} current={current} />)
    const items = screen.getAllByRole('listitem')
    expect(items).toHaveLength(4)
    items.forEach((item, index) => {
      const state = index < current ? 'completed' : index === current ? 'current step' : 'upcoming'
      expect(item).toHaveTextContent(new RegExp(`\\(${state}\\)`))
      expect(item.getAttribute('aria-current')).toBe(index === current ? 'step' : null)
    })
  })
  it('has no links, so a future step cannot be opened', () => {
    render(<Stepper steps={bookingSteps} current={1} />)
    expect(screen.queryByRole('link')).toBeNull()
    expect(screen.queryByRole('button')).toBeNull()
  })
})

describe('movie page booking choice', () => {
  it('asks for a showtime first, then the category, and VIP skips the category', () => {
    expect(missingChoice({ sessionChosen: false, needsCategory: true, categoryChosen: false, categoriesLoading: false })).toMatch(/showtime/)
    expect(missingChoice({ sessionChosen: true, needsCategory: true, categoryChosen: false, categoriesLoading: true })).toMatch(/Checking/)
    expect(missingChoice({ sessionChosen: true, needsCategory: true, categoryChosen: false, categoriesLoading: false })).toMatch(/category/)
    expect(missingChoice({ sessionChosen: true, needsCategory: true, categoryChosen: true, categoriesLoading: false })).toBeNull()
    expect(missingChoice({ sessionChosen: true, needsCategory: false, categoryChosen: false, categoriesLoading: false })).toBeNull()
  })
})

describe('skeletons', () => {
  it('announce loading once and hide their decoration from assistive technology', () => {
    render(
      <>
        <SkeletonBanner />
        <SkeletonSeatMap />
        <SkeletonSummary />
        <SkeletonPayment />
        <SkeletonCard />
        <Skeleton />
      </>,
    )
    expect(screen.getAllByRole('status')).toHaveLength(4)
    expect(screen.queryByRole('button')).toBeNull()
  })
  it('draws a seat map with no clickable seats', () => {
    render(<SkeletonSeatMap rows={2} cols={3} />)
    const map = screen.getByRole('status', { name: 'Loading seat map' })
    expect(within(map).queryByRole('button')).toBeNull()
  })
})

describe('seat page summary and hold button', () => {
  const show = (props: Partial<React.ComponentProps<typeof SeatsView>> = {}, selected = ['A-1', 'A-2']) =>
    render(
      <MemoryRouter>
        <SeatsView context={context} plan={null} layout={{ status: 'ready', layout }} quantity={10} selected={selected} onSelect={() => undefined} back="/" next="/next" {...props} />
      </MemoryRouter>,
    )
  const summary = () => within(screen.getByLabelText('Booking summary'))

  it('shows movie, cinema, time, seats, count and the total from the live prices only', () => {
    show()
    expect(summary().getByText('Film')).toBeInTheDocument()
    expect(summary().getAllByText(/SKY Cinemas/).length).toBeGreaterThan(0)
    expect(summary().getByText(/Selected Seats: 2/)).toBeInTheDocument()
    expect(summary().getByText('TOTAL PAYABLE')).toBeInTheDocument()
    expect(summary().getByText('7.00 KWD')).toBeInTheDocument()
    expect(screen.queryByText(/online fee|online pay/i)).toBeNull()
  })
  it('does not start a hold from selecting seats, only from Continue after agreeing', () => {
    const onContinue = vi.fn()
    show({ onContinue })
    const go = summary().getByRole('button', { name: /Continue to Payment/ })
    expect(go).toBeDisabled()
    fireEvent.click(summary().getByRole('checkbox'))
    fireEvent.click(summary().getByRole('button', { name: /Continue to Payment/ }))
    expect(onContinue).toHaveBeenCalledTimes(1)
  })
  it('disables Continue while the hold is running, so a second click cannot start another', () => {
    const onContinue = vi.fn()
    show({ onContinue, busy: true })
    fireEvent.click(summary().getByRole('checkbox'))
    const go = summary().getByRole('button', { name: /Reserving your seats/ })
    expect(go).toBeDisabled()
    fireEvent.click(go)
    expect(onContinue).not.toHaveBeenCalled()
  })
  it('stays on the seats with the error when the hold fails', () => {
    show({ onContinue: () => undefined, continueError: 'Some of the seats you chose were just taken.' })
    expect(summary().getByRole('alert')).toHaveTextContent('just taken')
    expect(summary().getByText(/Selected Seats: 2/)).toBeInTheDocument()
  })
  it('offers to continue, not to hold twice, when the seats are already held', () => {
    show({ held: { continueTo: '/account', onStartOver: () => undefined } })
    expect(summary().getByRole('link', { name: /Continue to Payment/ })).toHaveAttribute('href', '/account')
  })
  it.each([1, 10])('accepts %i seats', (count) => {
    const seats = Array.from({ length: count }, (_, i) => `A-${i + 1}`)
    show({}, seats)
    expect(summary().getByText(new RegExp(`Selected Seats: ${count}`))).toBeInTheDocument()
  })
})
