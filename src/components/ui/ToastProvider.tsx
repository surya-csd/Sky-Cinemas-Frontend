import { CircleCheck, Info, OctagonAlert, TriangleAlert, X } from 'lucide-react'
import { useCallback, useRef, useState, type ReactNode } from 'react'
import { cx } from './cx'
import type { Tone } from './Surface'
import { ToastContext, type Notify } from './toastContext'
import styles from './ToastProvider.module.css'

interface Toast {
  id: number
  message: string
  tone: Tone
}

const lifetime = 5000
const icons = { info: Info, success: CircleCheck, warning: TriangleAlert, danger: OctagonAlert } as const

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const nextId = useRef(0)

  const dismiss = useCallback((id: number) => setToasts((current) => current.filter((toast) => toast.id !== id)), [])

  const notify = useCallback<Notify>(
    (message, tone = 'info') => {
      const id = ++nextId.current
      setToasts((current) => [...current.slice(-3), { id, message, tone }])
      setTimeout(() => dismiss(id), lifetime)
    },
    [dismiss],
  )

  return (
    <ToastContext value={notify}>
      {children}
      <div className={styles.region} aria-live="polite">
        {toasts.map((toast) => {
          const Icon = icons[toast.tone]
          return (
            <div key={toast.id} className={cx(styles.toast, styles[toast.tone])} role={toast.tone === 'danger' ? 'alert' : 'status'}>
              <span className={styles.icon} aria-hidden="true">
                <Icon size={18} />
              </span>
              <p className={styles.message}>{toast.message}</p>
              <button type="button" className={styles.close} aria-label="Dismiss" onClick={() => dismiss(toast.id)}>
                <X size={14} />
              </button>
              <span className={styles.timer} aria-hidden="true" />
            </div>
          )
        })}
      </div>
    </ToastContext>
  )
}
