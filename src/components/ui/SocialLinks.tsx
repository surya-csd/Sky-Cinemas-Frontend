import { useQuery } from '@tanstack/react-query'
import { siteQuery } from '@/api/queries'
import { cx } from './cx'
import styles from './SocialLinks.module.css'

const paths = {
  Instagram:
    'M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5Zm0 2a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3V7a3 3 0 0 0-3-3H7Zm5 3.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9Zm0 2a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Zm5-3.3a1.1 1.1 0 1 1 0 2.2 1.1 1.1 0 0 1 0-2.2Z',
  Facebook:
    'M13.5 22v-8.2h2.8l.5-3.3h-3.3V8.4c0-1 .4-1.7 1.8-1.7H17V3.8C16.6 3.7 15.7 3.6 14.7 3.6c-2.6 0-4.3 1.6-4.3 4.4v2.5H7.5v3.3h2.9V22h3.1Z',
} as const

/** Round social buttons. Only the networks that have an address in the site content are shown. */
export function SocialLinks({ className }: { className?: string }) {
  const { data: site } = useQuery(siteQuery)
  const links = [
    { name: 'Instagram', href: site?.instagramUrl },
    { name: 'Facebook', href: site?.facebookUrl },
  ] as const
  const shown = links.filter((link) => link.href)
  if (shown.length === 0) return null

  return (
    <ul className={cx(styles.list, className)} aria-label="SKY Cinemas on social media">
      {shown.map((link) => (
        <li key={link.name}>
          <a href={link.href} target="_blank" rel="noreferrer" aria-label={`SKY Cinemas on ${link.name}`} className={cx(styles.link, styles[link.name])}>
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
              <path d={paths[link.name]} fill="currentColor" />
            </svg>
          </a>
        </li>
      ))}
    </ul>
  )
}
