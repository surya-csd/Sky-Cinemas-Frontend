/*
 * Sample values copied from the Figma design, used only by the development preview.
 * None of this is real cinema data, and this module is not part of the production build.
 */
import type { MovieDetail, Schedule, Showtime } from '@/api/types'
import p1 from '@/assets/design/sample-1.jpg'
import p2 from '@/assets/design/sample-2.jpg'
import p3 from '@/assets/design/sample-3.jpg'
import p4 from '@/assets/design/sample-4.jpg'
import p5 from '@/assets/design/sample-5.jpg'
import type { AccountBooking, AccountCard, AccountProfile } from '@/api/mvc/myAccount'
import type { BookingContext, SeatPlan } from '@/features/booking/types'
import type { TopTen } from '@/features/movies/TopTenView'

const posters = [p1, p2, p3, p4, p5]
const day = '2026-12-09'

export const detail: MovieDetail = {
  movie: {
    id: 'sample', title: 'Solaris Prime', language: 'English (Arabic Sub)', genre: 'Sci-Fi, Adventure', rating: 'PG12',
    runTimeMinutes: 138, openingDate: day, posterUrl: p1, trailerId: null,
  },
  status: 'now-showing',
  synopsis: 'When an orbital ark loses contact above a luminous aurora cloudscape, a lone navigator must bridge two worlds before the horizon collapses.',
  cast: [],
  directors: [],
  snapshotAsOf: null,
}

const session = (sessionId: string, time: string, vip = false): Showtime => ({
  sessionId,
  startsAt: `${day}T${time}:00`,
  screen: vip ? 'VIP' : 'Screen 1',
  experience: vip ? 'VIP' : '2D Barco Laser',
  seatsAvailable: null,
})

export const sessions = [
  session('s1400', '14:00'), session('s1630', '16:30'), session('s1900', '19:00'), session('s2345', '23:45'),
  session('v1715', '17:15', true), session('v2015', '20:15', true),
]

export const schedule: Schedule = {
  dates: ['2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13'],
  date: day,
  movies: [
    { movie: detail.movie, sessions },
    {
      movie: { ...detail.movie, id: 'sample-2', title: 'Shadow Protocol', genre: 'Action, Thriller', rating: 'R15', runTimeMinutes: 114, posterUrl: p2 },
      sessions: [session('t1615', '16:15'), session('t1900', '19:00', true), session('t2130', '21:30')],
    },
    {
      movie: { ...detail.movie, id: 'sample-3', title: 'Aetheria', genre: 'Fantasy, Mystery', rating: 'PG12', runTimeMinutes: 126, posterUrl: p3 },
      sessions: [session('u1430', '14:30'), session('u1715', '17:15'), session('u2045', '20:45')],
    },
  ],
  snapshotAsOf: null,
}

export const context = (vip: boolean): BookingContext => ({
  sessionId: vip ? 'v2015' : 's1630',
  movieId: 'sample',
  date: day,
  title: detail.movie.title,
  posterUrl: p1,
  rating: 'PG12',
  meta: 'Sci-Fi • English • 2h 18m',
  startsAt: `${day}T${vip ? '20:15' : '16:30'}:00`,
  screen: vip ? 'Screen 3 • VIP Lounge' : 'Screen 1',
  experience: vip ? 'VIP' : '2D Barco Laser',
  isVip: vip,
})

const row = (label: string, seats: number, ...taken: number[]) => ({ label, seats, taken })

export const seatPlan = (vip: boolean): SeatPlan =>
  vip
    ? {
        capacity: 20,
        sections: [
          {
            name: 'VIP Sandal Tufted Chaise Loungers',
            price: 7,
            rows: [row('V1', 6, 2), row('V2', 6, 5), row('V3', 6, 1), row('V4', 6, 4)],
          },
        ],
      }
    : {
        capacity: 60,
        sections: [
          { name: 'General Section', price: 3.5, rows: [row('A', 10), row('B', 10, 4, 5), row('C', 10, 7), row('D', 10, 3)] },
          { name: 'Family Section', price: 5, family: true, rows: [row('E', 10, 8), row('F', 10, 5)] },
        ],
      }

export const defaultSeats = (vip: boolean) => (vip ? ['V3-3', 'V3-4'] : ['D-5', 'D-6'])

export const chart: TopTen = {
  week: 'Week of Dec 11–14, 2026',
  updated: 'Dec 14, 2026',
  total: '$199.7M',
  movies: ['Solaris Prime', 'Shadow Protocol', 'Aetheria', 'Neon Meridian', 'Desert Frequencies', 'The Last Orchard', 'Tide & Ember', 'Paper Comets', 'Midnight Relay', 'Glass Harbor'].map(
    (title, index) => ({
      rank: index + 1,
      title,
      genre: ['Sci-Fi', 'Action', 'Adventure', 'Drama'][index % 4] ?? 'Drama',
      posterUrl: posters[index % posters.length] ?? p1,
      gross: `$${(64 - index * 5.6).toFixed(1)}M`,
      movieId: 'sample',
      playing: index < 7,
    }),
  ),
}

export const profile: AccountProfile & { name: string } = {
  name: 'Faisal Al-Sabah', firstName: 'Faisal', lastName: 'Al-Sabah', email: 'faisal@example.com', mobile: '99990000', address1: '', address2: '',
}

export const bookings: AccountBooking[] = [
  { id: '8419', infoId: '1', movie: 'Solaris Prime', showTime: 'Dec 09, 4:30 PM', bookedAt: 'Dec 08, 9:10 PM', quantity: '2', seats: 'D5, D6', amount: '7.500 KWD', payment: 'KNET', cancelled: false },
  { id: '8104', infoId: '2', movie: 'Shadow Protocol', showTime: 'Dec 04, 9:15 PM', bookedAt: 'Dec 03, 6:00 PM', quantity: '2', seats: 'B1, B2', amount: '20.000 KWD', payment: 'CC', cancelled: false },
]

export const card: AccountCard = { number: '1234567890129857', balance: '20.000 KWD', loyaltyPoints: '240', freeTickets: '1' }
