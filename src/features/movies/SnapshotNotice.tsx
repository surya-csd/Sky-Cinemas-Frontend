import { formatDate } from '@/lib/format'
import styles from './SnapshotNotice.module.css'

/** A quiet one-line note, shown only while the API serves saved data instead of live listings. */
export function SnapshotNotice({ asOf }: { asOf: string | null }) {
  if (!asOf) return null
  return <p className={styles.note}>Saved listings as of {formatDate(asOf)}</p>
}
