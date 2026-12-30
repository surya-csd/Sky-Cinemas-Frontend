import { useId, useRef, type ReactNode } from 'react'
import { cx } from './cx'
import { ScrollHint } from './ScrollHint'
import styles from './Tabs.module.css'

interface Option<T extends string> {
  value: T
  label: string
  /** Shown before the label. */
  icon?: ReactNode
  /** A premium option: gold-trimmed even when it is not the selected one. */
  special?: boolean
}

interface TabsProps<T extends string> {
  label: string
  options: readonly Option<T>[]
  value: T
  onChange: (value: T) => void
  children: ReactNode
}

export function Tabs<T extends string>({ label, options, value, onChange, children }: TabsProps<T>) {
  const id = useId()
  const row = useRef<HTMLDivElement>(null)

  return (
    <div>
      <ScrollHint target={row} />
      <div ref={row} role="tablist" aria-label={label} className={cx(styles.row, styles.tabList)}>
        {options.map((option, index) => (
          <button
            key={option.value}
            type="button"
            role="tab"
            id={`${id}-${option.value}`}
            aria-selected={option.value === value}
            aria-controls={`${id}-panel`}
            tabIndex={option.value === value ? 0 : -1}
            className={cx(styles.tab, option.special && styles.special, option.value === value && styles.selected)}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => {
              const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
              const next = options[(index + step + options.length) % options.length]
              if (!step || !next) return
              onChange(next.value)
              document.getElementById(`${id}-${next.value}`)?.focus()
            }}
          >
            {option.icon}
            {option.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${value}`}>
        {children}
      </div>
    </div>
  )
}

/** A single-choice row of pill buttons, used for date selection. */
export function Chips<T extends string>({ label, options, value, onChange }: Omit<TabsProps<T>, 'children'>) {
  const row = useRef<HTMLDivElement>(null)
  return (
    <>
    <ScrollHint target={row} />
    <div ref={row} role="group" aria-label={label} className={styles.row}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          className={cx(styles.chip, option.value === value && styles.active)}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
    </>
  )
}
