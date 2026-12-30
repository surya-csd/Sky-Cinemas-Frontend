import type { HTMLAttributes } from 'react'
import { cx } from '@/components/ui/cx'
import styles from './Container.module.css'

type ContainerProps = HTMLAttributes<HTMLDivElement> & { size?: 'narrow' | 'default' | 'wide' }

export function Container({ size = 'default', className, ...rest }: ContainerProps) {
  return <div {...rest} className={cx(styles.container, styles[size], className)} />
}
