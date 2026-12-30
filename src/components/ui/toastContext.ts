import { createContext, useContext } from 'react'
import type { Tone } from './Surface'

export type Notify = (message: string, tone?: Tone) => void

export const ToastContext = createContext<Notify | null>(null)

export function useToast(): Notify {
  const notify = useContext(ToastContext)
  if (!notify) throw new Error('useToast must be used inside ToastProvider')
  return notify
}
