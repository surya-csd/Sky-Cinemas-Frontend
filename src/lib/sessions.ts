import type { Showtime } from '@/api/types'
import { lateNightBeforeHour } from '@/config/booking'

export const isVipSession = (session: Showtime) =>
  session.screen?.toUpperCase() === 'VIP' || session.experience?.startsWith('VIP') === true || session.experience === 'VIIP'

export const isStandardSession = (session: Showtime) => session.experience === 'STANDARD'

/** Sessions the service gave no price group for: their experience is not known. */
export const isUnclassified = (session: Showtime) => !isVipSession(session) && !isStandardSession(session)

/** Hour of day (0-23) in the cinema's local time. The service sends local time with no offset, so read it from the text, never through the browser's time zone. */
const localHour = (startsAt: string) => {
  const match = /T(\d{2}):/.exec(startsAt)
  return match ? Number(match[1]) : null
}

export const isLateNight = (session: Showtime) => {
  const hour = localHour(session.startsAt)
  return hour !== null && hour < lateNightBeforeHour
}

export type ShowtimeKind = 'vip' | 'standard' | 'other'

export interface ShowtimeClass {
  vip: boolean
  /** Independent of VIP: a late show can also be a VIP one. */
  lateNight: boolean
  standard: boolean
  /** The experience the service reported, for showing as-is when it is neither VIP nor Standard. */
  kind: ShowtimeKind
}

/** The one place that decides what kind of showtime this is. Every screen reads this, none re-derives it. */
export const classifyShowtime = (session: Showtime): ShowtimeClass => {
  const vip = isVipSession(session)
  const standard = !vip && isStandardSession(session)
  return { vip, lateNight: isLateNight(session), standard, kind: vip ? 'vip' : standard ? 'standard' : 'other' }
}

/** The live service sends neither screen nor experience for most listings; VIP/Standard UI is shown only when it does. */
export const hasExperienceData = (sessions: Showtime[]) => sessions.some((s) => s.screen !== null || s.experience !== null)
