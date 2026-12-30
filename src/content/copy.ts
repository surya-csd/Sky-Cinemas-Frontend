/*
 * Static wording from the Figma design, kept in one place for the business to review.
 * "Verified" lines also appear on the existing website; the rest has only the design as its source.
 */
import birthday from '@/assets/design/event-birthday.jpg'
import corporate from '@/assets/design/event-corporate.jpg'
import privateHire from '@/assets/design/event-private.jpg'
import school from '@/assets/design/event-school.jpg'
import serviceBirthday from '@/assets/design/service-birthday.jpg'
import serviceCorporate from '@/assets/design/service-corporate.jpg'
import servicePrivate from '@/assets/design/service-private.jpg'
import serviceSchool from '@/assets/design/service-school.jpg'
import butter from '@/assets/design/snack-butter.jpg'
import caramel from '@/assets/design/snack-caramel.jpg'
/** The developer's logo, exactly as supplied (transparent background, original colours). Replace this one file to change it everywhere (same name, any PNG/SVG of similar proportions). */
import developerLogo from '@/assets/v2code-logo.png'
import cola from '@/assets/design/snack-cola.jpg'
import nachos from '@/assets/design/snack-nachos.jpg'

export const brand = {
  announcement: 'Book your seats online at SKY Cinemas, Dalal Complex — Fresh popcorn, nachos & drinks at the Cinema Café.',
  summary:
    'Your one-stop movie destination in Kuwait — combining Barco laser projection, cozy ambience, and seamless online booking.',
  tagline: 'Beyond Movies. Into Experiences.',
  developer: 'V2Code Global Private Limited',
  developerUrl: 'https://thev2code.com/',
  developerLogo,
  developerLogoAlt: 'V2Code Global logo',
}

export const contact = {
  fax: '(00965) 22286999', // verified
  hours: 'From 9:00 AM to Till 3:00 PM', // verified
  mapUrl: 'https://www.google.com/maps/search/?api=1&query=SKY+Cinemas+Dalal+Complex+Salmiya',
  /** Google's keyless embed of the same search, shown on the Contact page. */
  mapEmbedUrl: 'https://www.google.com/maps?q=SKY+Cinemas+Dalal+Complex+Salmiya+Kuwait&z=16&output=embed',
}

// Verified
export const familySeatingNote =
  'Families seating section is not permitted for bachelors and wrong seating selection could lead to losing your chance to watch the movie and not getting any ticket refund.'

export const seatTerms = [
  'Tickets can only be collected using your Booking Reference at the Kiosk or the Box Office in the theatre.',
  "If you fail to collect the tickets you have reserved, the tickets amount won't be reimbursed.",
  'All tickets sale are final and cancelations are not accepted.',
  'Children of all ages need tickets for admission.',
  'Bachelors are not allowed to be seated in the Families seating area and Cinema management has the right to cancel your ticket without refund.',
]

export const occasions = [
  { title: 'Private Screenings', serviceTitle: 'Private Screenings', image: privateHire, serviceImage: servicePrivate, group: 'VIP & Family', tone: 'violet', text: 'Reserve an entire auditorium for family premieres and private gatherings.' },
  { title: 'Corporate Events', serviceTitle: 'Corporate Events', image: corporate, serviceImage: serviceCorporate, group: 'Business & Launches', tone: 'gold', text: 'Host product launches, town halls, and client movie nights.' },
  { title: 'School Bookings', serviceTitle: 'School Screenings', image: school, serviceImage: serviceSchool, group: 'Student Groups', tone: 'mint', text: 'Daytime educational and group movie outings for students.' },
  { title: 'Birthday Parties', serviceTitle: 'Birthday Parties', image: birthday, serviceImage: serviceBirthday, group: 'Party Packages', tone: 'coral', text: 'Celebrate with custom snack packages and a private cinema screen.' },
] as const

export const snacks = [
  { title: 'Caramel Popcorn & Sodas', image: caramel },
  { title: 'Classic Butter Popcorn', image: butter },
  { title: 'Loaded Cheese Nachos', image: nachos },
  { title: 'Iced Cola', image: cola },
]
