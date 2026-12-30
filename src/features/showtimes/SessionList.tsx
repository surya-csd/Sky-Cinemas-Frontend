import { Crown, Moon } from 'lucide-react'
import { Link } from 'react-router'
import type { Showtime } from '@/api/types'
import { cx } from '@/components/ui/cx'
import { formatTime } from '@/lib/format'
import { classifyShowtime } from '@/lib/sessions'
import styles from './SessionList.module.css'

interface Props {
  sessions: Showtime[]
  selectedId?: string
  /** Give one of these: a link target, or a selection handler. */
  hrefFor?: (session: Showtime) => string
  onSelect?: (session: Showtime) => void
}

export function SessionList({ sessions, selectedId, hrefFor, onSelect }: Props) {
  return (
    <ul className={styles.list}>
      {sessions.map((session) => {
        const kind = classifyShowtime(session)
        const detail = kind.kind === 'other' ? session.experience : session.screen
        const className = cx(styles.session, kind.vip && styles.vip, kind.lateNight && styles.late, session.sessionId === selectedId && styles.selected)
        const content = (
          <>
            {kind.vip && (
              <span className={styles.vipTag}>
                <Crown size={11} aria-hidden="true" /> VIP
              </span>
            )}
            <strong>{formatTime(session.startsAt)}</strong>
            {kind.lateNight && (
              <span className={styles.lateTag}>
                <Moon size={11} aria-hidden="true" />
                <span className={styles.stars} aria-hidden="true">✦</span> Late Night
              </span>
            )}
            {detail && <span className={styles.detail}>{detail}</span>}
          </>
        )
        return (
          <li key={session.sessionId}>
            {hrefFor ? (
              <Link to={hrefFor(session)} className={className}>
                {content}
              </Link>
            ) : (
              <button type="button" className={className} aria-pressed={session.sessionId === selectedId} onClick={() => onSelect?.(session)}>
                {content}
              </button>
            )}
          </li>
        )
      })}
    </ul>
  )
}
