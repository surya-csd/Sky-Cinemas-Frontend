import { formatKWD } from '@/lib/currency'
import type { SessionRef } from '@/config/routes'

/** What every booking step shows about the chosen screening. */
export interface BookingContext extends SessionRef {
  title: string
  posterUrl: string
  rating: string
  meta: string
  startsAt: string
  screen: string | null
  experience: string | null
  isVip: boolean
}

export interface SeatRow {
  label: string
  /** Number of seats in the row. */
  seats: number
  /** Seat numbers already sold. */
  taken: number[]
}

export interface SeatSection {
  name: string
  /** Price per seat in KWD. */
  price: number
  family?: boolean
  rows: SeatRow[]
}

export interface SeatPlan {
  capacity: number
  sections: SeatSection[]
}

/** Kept as the name the booking screens use; the format lives in lib/currency.ts. */
export const money = (value: number) => formatKWD(value)


/** VIP loungers keep the hyphen: "V3-3" would be unreadable as "V33". */
export const seatName = (seat: string) => (/^V\d/.test(seat) ? seat : seat.replace('-', ''))
