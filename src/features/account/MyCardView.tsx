import { useQueryClient } from '@tanstack/react-query'
import { formatKWD } from '@/lib/currency'
import { useState } from 'react'
import art from '@/assets/design/movie-card-art.jpg'
import { linkMovieCard, type AccountCard } from '@/api/mvc/myAccount'
import { Alert, Badge, Button, ButtonLink, Panel, TextField } from '@/components/ui'
import { paths } from '@/config/routes'
import { AccountShell } from './AccountShell'
import styles from './Account.module.css'

export function MyCardView({ name, card }: { name: string; card: AccountCard | null }) {
  const queryClient = useQueryClient()
  const [number, setNumber] = useState('')
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null)

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setNote(null)
    void linkMovieCard(number).then(async (result) => {
      setNote({ tone: result.ok ? 'success' : 'danger', text: result.message })
      if (result.ok) await queryClient.invalidateQueries({ queryKey: ['my-account'] })
      setBusy(false)
    })
  }

  return (
    <AccountShell title="My SKY Movie Card" name={name}>
      <header>
        <h1>My SKY Movie Card</h1>
        <p className={styles.muted}>Link your SKY Movie Card to pay for tickets online and track your loyalty points.</p>
      </header>
      <div className={styles.cards}>
        <Panel tone="warm" edge="gold">
          <img className={styles.art} src={art} alt="SKY Movie Card" />
          <p className={styles.number}>
            <span>{card?.number ?? '•••• •••• •••• ••••'}</span>
            <Badge tone={card ? 'success' : 'info'}>{card ? 'Linked' : 'Not linked'}</Badge>
          </p>
          <div className={styles.stats}>
            <div>
              Account Balance <strong>{formatKWD(card?.balance)}</strong>
            </div>
            <div>
              Loyalty Points <strong>{card?.loyaltyPoints || '—'}</strong>
            </div>
            <div>
              Free Ticket(s) <strong>{card?.freeTickets || '—'}</strong>
            </div>
          </div>
          {card && (
            <ButtonLink to={paths.movieCardRecharge}>Recharge card</ButtonLink>
          )}
        </Panel>
        {!card && (
          <Panel edge="violet">
            <h2>Link your Movie Card</h2>
            <form noValidate onSubmit={submit} className={styles.form}>
              <TextField label="SKY Movie Card Number" inputMode="numeric" autoComplete="off" maxLength={16} value={number} onChange={(event) => setNumber(event.target.value.replace(/\D/g, ''))} />
              {note && (
                <div className={styles.full}>
                  <Alert tone={note.tone}>{note.text}</Alert>
                </div>
              )}
              <div className={styles.full}>
                <Button type="submit" loading={busy}>
                  Save
                </Button>
              </div>
            </form>
            <Alert tone="info">Misplaced or damaged card? Replace it at Dalal Complex Box Office and link the new number here.</Alert>
          </Panel>
        )}
      </div>
    </AccountShell>
  )
}
