import { useQuery } from '@tanstack/react-query'
import { Armchair, Ticket } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { toApiError } from '@/api/errors'
import { isClassifiedExperience } from '@/api/mvc/bookingInit'
import { categoriesQuery, movieSessionsQuery, nowShowingQuery } from '@/api/queries'
import type { Showtime } from '@/api/types'
import { Alert, Button, SelectField } from '@/components/ui'
import { toBooking } from '@/config/routes'
import { env } from '@/config/env'
import { formatDay, formatTime } from '@/lib/format'
import { hasExperienceData, isLateNight, isStandardSession, isVipSession } from '@/lib/sessions'
import { VipShows } from './VipShows'
import { offeredCategories } from './offeredCategories'
import styles from './QuickBooking.module.css'

const experienceLabels = { standard: 'Standard', vip: 'VIP' } as const
type Experience = keyof typeof experienceLabels

const experienceOf = (session: Showtime): Experience | null => (isVipSession(session) ? 'vip' : isStandardSession(session) ? 'standard' : null)

/**
 * Each choice depends on the one before it: the film decides which experiences are offered, the experience decides which dates,
 * and the date decides which times. Nothing is offered that the live service does not list for the film.
 */
export function QuickBooking() {
  const navigate = useNavigate()
  const [movieId, setMovieId] = useState('')
  const [chosenExperience, setChosenExperience] = useState('')
  const [date, setDate] = useState('')
  const [sessionId, setSessionId] = useState('')
  const [chosenCategory, setChosenCategory] = useState('')

  const films = useQuery(nowShowingQuery)
  const chosen = useQuery({ ...movieSessionsQuery(movieId), enabled: movieId !== '' })

  const movieOptions = (films.data?.movies ?? []).map((movie) => ({ value: movie.id, label: movie.title }))
  const days = movieId ? (chosen.data ?? []) : []

  // Experiences exist only when the service told us which sessions are VIP or Standard.
  const allSessions = days.flatMap((day) => day.sessions)
  const experiences: Experience[] = hasExperienceData(allSessions)
    ? (Object.keys(experienceLabels) as Experience[]).filter((value) => allSessions.some((session) => experienceOf(session) === value))
    : []
  // A film with a single experience needs no choice.
  const experience = experiences.length === 1 ? (experiences[0] ?? '') : chosenExperience
  const needsExperience = experiences.length > 1 && experience === ''
  const matches = (session: Showtime) => experiences.length === 0 || experienceOf(session) === experience

  const dateOptions = needsExperience ? [] : days.filter((day) => day.sessions.some(matches)).map((day) => day.date)
  const sessions = date && !needsExperience ? (days.find((day) => day.date === date)?.sessions ?? []).filter(matches) : []
  const error = films.error ?? chosen.error
  const selected = sessions.find((session) => session.sessionId === sessionId)
  // With the legacy handoff on, a showtime whose experience is not explicitly Standard or VIP cannot be booked online.
  // The ticket category (Standard shows only) comes from the live service for the chosen showtime. Nothing is pre-selected unless
  // the service offers exactly one; a VIP show has no category.
  const vip = selected !== undefined && isVipSession(selected)
  const categories = useQuery({ ...categoriesQuery(sessionId), enabled: selected !== undefined && !vip, retry: false })
  const offered = offeredCategories(categories.data)
  const categoryOptions = (['general', 'family'] as const).filter((key) => offered?.[key] !== undefined).map((key) => ({ value: key, label: offered?.[key] ?? key }))
  const category = categoryOptions.length === 1 ? (categoryOptions[0]?.value ?? '') : categoryOptions.some((o) => o.value === chosenCategory) ? chosenCategory : ''
  const categoryMissing = selected !== undefined && !vip && category === ''
  const unclassified = env.mvcBookingHandoff && selected !== undefined && !isClassifiedExperience(selected.experience)

  return (
    <section className={styles.panel} aria-labelledby="quick-booking">
      <div className={styles.head}>
        <span className={styles.icon} aria-hidden="true">
          <Ticket size={18} />
        </span>
        <h2 id="quick-booking">Find Your Perfect Show</h2>
        <span className={styles.chip}>
          <Armchair size={13} aria-hidden="true" /> Instant Seat Selection
        </span>
      </div>
      <form
        className={styles.fields}
        style={{ ["--fields" as string]: vip ? 4 : 5 }}
        onSubmit={(event) => {
          event.preventDefault()
          if (!sessionId) return
          if (categoryMissing) return
          void navigate(toBooking('seats', { sessionId, movieId, date }, vip || !category ? {} : { cat: category }))
        }}
      >
        <SelectField
          hideLabel
          label="Select a Movie"
          placeholder="Select movie"
          value={movieId}
          options={movieOptions}
          disabled={movieOptions.length === 0}
          onChange={(event) => {
            setMovieId(event.target.value)
            setChosenExperience('')
            setDate('')
            setSessionId('')
            setChosenCategory('')
          }}
        />
        <SelectField
          hideLabel
          label="Select Experience"
          placeholder={movieId && experiences.length === 0 ? 'Any experience' : 'Select experience'}
          value={experience}
          options={experiences.map((value) => ({ value, label: experienceLabels[value] }))}
          disabled={experiences.length < 2}
          onChange={(event) => {
            setChosenExperience(event.target.value)
            setDate('')
            setSessionId('')
          }}
        />
        <SelectField
          hideLabel
          label="Select Date"
          placeholder="Select date"
          value={date}
          options={dateOptions.map((value) => ({ value, label: formatDay(value) }))}
          disabled={dateOptions.length === 0}
          onChange={(event) => {
            setDate(event.target.value)
            setSessionId('')
          }}
        />
        <SelectField
          hideLabel
          label="Select Time"
          placeholder="Select time"
          value={sessionId}
          options={sessions.map((session) => ({
            value: session.sessionId,
            label: [formatTime(session.startsAt), session.screen, isLateNight(session) ? 'Late Night' : ''].filter(Boolean).join(' · '),
          }))}
          disabled={sessions.length === 0}
          onChange={(event) => {
            setSessionId(event.target.value)
            setChosenCategory('')
          }}
        />
        {/* A VIP show is one class of seat, so the field is removed for it instead of being shown disabled. */}
        {!vip && (
          <SelectField
            hideLabel
            label="Select Category"
            placeholder={categories.isPending && selected ? 'Checking categories…' : 'Select category'}
            value={category}
            options={categoryOptions}
            disabled={!selected || categoryOptions.length < 2}
            onChange={(event) => setChosenCategory(event.target.value)}
          />
        )}
        <Button type="submit" className={styles.submit} disabled={!sessionId || unclassified || categoryMissing || (selected !== undefined && !vip && categories.isError)}>
          <Ticket size={15} aria-hidden="true" /> Book Now
        </Button>
      </form>
      <VipShows movieId={movieId} />
      {unclassified && <Alert tone="info">This showtime cannot be booked online yet. Please visit the Box Office or choose another showtime.</Alert>}
      {categories.isError && selected && !vip && <Alert tone="danger">{toApiError(categories.error).message}</Alert>}
      {error && <Alert tone="danger">{toApiError(error).message}</Alert>}
    </section>
  )
}
