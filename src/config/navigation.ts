import { paths } from './routes'

export interface NavItem {
  label: string
  to: string
  highlight?: boolean
}

export const primaryNav: readonly NavItem[] = [
  { label: 'Home', to: paths.home },
  { label: 'Movies', to: paths.movies },
  { label: 'Showtimes', to: paths.showtimes },
  { label: 'Top 10 U.S. Movies', to: paths.topTen },
  { label: 'VIP', to: paths.vip, highlight: true },
  { label: 'Movie Card', to: paths.movieCard },
  { label: 'Services', to: paths.services },
  { label: 'Contact Us', to: paths.contact },
]

export const footerColumns: readonly { title: string; items: readonly NavItem[] }[] = [
  { title: 'Explore', items: primaryNav.slice(0, 4) },
  { title: 'Experiences', items: primaryNav.slice(4) },
]

export const accountNav: readonly NavItem[] = [
  { label: 'Booking History', to: paths.bookings },
  { label: 'My SKY Movie Card', to: paths.myCard },
  { label: 'Edit Profile', to: paths.account },
  { label: 'Change Password', to: paths.password },
]
