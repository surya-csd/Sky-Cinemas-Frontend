import { ChevronDown } from 'lucide-react'
import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import styles from './FormControls.module.css'

interface FieldProps {
  label: string
  /** Keeps the label for screen readers but does not draw it (the control explains itself, e.g. through its placeholder). */
  hideLabel?: boolean
  error?: string
  hint?: string
}

interface ControlA11y {
  id: string
  className: string | undefined
  'aria-invalid': boolean | undefined
  'aria-describedby': string | undefined
}

function Field({ label, hideLabel, error, hint, children }: FieldProps & { children: (a11y: ControlA11y) => ReactNode }) {
  const id = useId()
  const message = error ?? hint
  return (
    <div className={styles.field}>
      <label htmlFor={id} className={hideLabel ? `${styles.label} visually-hidden` : styles.label}>
        {label}
      </label>
      {children({
        id,
        className: styles.control,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': message ? `${id}-message` : undefined,
      })}
      {message && (
        <span id={`${id}-message`} className={error ? styles.error : styles.hint}>
          {message}
        </span>
      )}
    </div>
  )
}

type TextFieldProps = FieldProps &
  Omit<InputHTMLAttributes<HTMLInputElement>, 'id' | 'className'> & { icon?: ReactNode; trailing?: ReactNode; after?: ReactNode }

/** `after` sits in the same row as the input, outside it, centred on its box (the security-code picture and refresh button). */
export function TextField({ label, error, hint, icon, trailing, after, ...input }: TextFieldProps) {
  return (
    <Field label={label} error={error} hint={hint}>
      {(a11y) => (
        <span className={styles.wrap}>
          {icon && <span className={styles.icon}>{icon}</span>}
          <input {...input} {...a11y} />
          {trailing && <span className={styles.trailing}>{trailing}</span>}
          {after}
        </span>
      )}
    </Field>
  )
}

export interface SelectOption {
  value: string
  label: string
}

type SelectFieldProps = FieldProps &
  Omit<SelectHTMLAttributes<HTMLSelectElement>, 'id' | 'className'> & {
    options: readonly SelectOption[]
    placeholder?: string
  }

export function SelectField({ label, hideLabel, error, hint, options, placeholder, ...select }: SelectFieldProps) {
  return (
    <Field label={label} hideLabel={hideLabel} error={error} hint={hint}>
      {(a11y) => (
        <span className={styles.selectWrap}>
          <select {...select} {...a11y}>
            {placeholder && <option value="">{placeholder}</option>}
            {options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <ChevronDown size={16} strokeWidth={2} className={styles.chevron} aria-hidden="true" />
        </span>
      )}
    </Field>
  )
}

export function TextArea({ label, ...area }: FieldProps & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'id' | 'className'>) {
  return (
    <Field label={label}>{(a11y) => <textarea rows={4} {...area} {...a11y} />}</Field>
  )
}

export function Checkbox({ label, ...input }: { label: ReactNode } & Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  return (
    <label className={styles.checkbox}>
      <input type="checkbox" {...input} />
      <span>{label}</span>
    </label>
  )
}
