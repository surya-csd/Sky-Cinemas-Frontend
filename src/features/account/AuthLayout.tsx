import { CircleCheck, Eye, EyeOff } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import lobby from '@/assets/design/auth-lobby.jpg'
import { FocusHeader } from '@/components/layout/FocusHeader'
import { Page } from '@/components/layout/Page'
import { Button, Eyebrow, Panel, TextField } from '@/components/ui'
import styles from './Auth.module.css'

interface Props {
  title: string
  eyebrow: string
  heading: string
  points: string[]
  children: ReactNode
}

export function AuthLayout({ title, eyebrow, heading, points, children }: Props) {
  return (
    <>
      <FocusHeader />
      <Page title={title} bare>
        <Panel edge="violet" className={styles.split}>
          <div className={styles.art}>
            <img src={lobby} alt="" />
            <div>
              <Eyebrow>{eyebrow}</Eyebrow>
              <p className={styles.heading}>{heading}</p>
              <ul>
                {points.map((point) => (
                  <li key={point}>
                    <CircleCheck size={15} aria-hidden="true" /> {point}
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className={styles.form}>{children}</div>
        </Panel>
      </Page>
    </>
  )
}

export function PasswordField(props: Omit<Parameters<typeof TextField>[0], 'type' | 'trailing'>) {
  const [shown, setShown] = useState(false)
  return (
    <TextField
      {...props}
      type={shown ? 'text' : 'password'}
      trailing={
        <Button variant="ghost" aria-label={shown ? 'Hide password' : 'Show password'} aria-pressed={shown} onClick={() => setShown(!shown)}>
          {shown ? <EyeOff size={16} /> : <Eye size={16} />}
        </Button>
      }
    />
  )
}
