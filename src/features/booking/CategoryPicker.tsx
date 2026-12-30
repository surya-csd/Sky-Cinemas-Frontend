import { Check, UserRound, Users } from 'lucide-react'
import { IconTile, Panel } from '@/components/ui'
import { cx } from '@/components/ui/cx'
import { familySeatingNote } from '@/content/copy'
import styles from './CategoryPicker.module.css'

export type Category = 'family' | 'general'

interface Props {
  vip?: boolean
  category: Category | null
  onCategory: (category: Category) => void
  /** Free seats per category. Omitted when no live seat plan is available. */
  availability?: Partial<Record<Category, number>>
  /** Categories the live service offers for the chosen session, with its own labels. Omit to show both. */
  offered?: Partial<Record<Category, string>>
  /** Shown instead of the category options while categories load, or when the service refuses (e.g. sold out). */
  notice?: { tone: 'info' | 'error'; text: string }
}

export function CategoryPicker({ vip, category, onCategory, availability, offered, notice }: Props) {
  // A VIP show is one class of seat: no category (and no quantity) to choose, so nothing is drawn.
  if (vip) return null
  return (
    <Panel edge="gold">
      <div className={styles.head}>
        <IconTile>
          <Users size={18} />
        </IconTile>
        <h2>Select Category</h2>
      </div>
      {notice && (
        <p role={notice.tone === 'error' ? 'alert' : 'status'} className={styles.note}>
          {notice.text}
        </p>
      )}
      {!notice && (
        <>
          <div className={styles.categories} role="radiogroup" aria-label="Please select your category">
            {(['general', 'family'] as const)
              .filter((value) => !offered || offered[value] !== undefined)
              .map((value) => {
              const free = availability?.[value]
              return (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={category === value}
                  className={cx(styles.category, category === value && styles.active)}
                  onClick={() => onCategory(value)}
                >
                  <span className={styles.icon} aria-hidden="true">
                    {value === 'family' ? <Users size={18} /> : <UserRound size={18} />}
                  </span>
                  <span className={styles.label}>
                    <strong>{offered?.[value] ?? (value === 'family' ? 'Family' : 'General')}</strong>
                    <small>
                      {free === undefined
                        ? 'Seat count shows once seats are loaded'
                        : `${free} seat${free === 1 ? '' : 's'} available`}
                    </small>
                  </span>
                  <span className={styles.check} aria-hidden="true">
                    <Check size={14} />
                  </span>
                </button>
              )
            })}
          </div>
          <p className={styles.note}>
            <strong>Please Note:</strong> {familySeatingNote}
          </p>
        </>
      )}
    </Panel>
  )
}
