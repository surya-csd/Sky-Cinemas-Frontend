import { useQuery } from '@tanstack/react-query'
import { formatKWD } from '@/lib/currency'
import { useState } from 'react'
import { loadRechargePlans, startRecharge, type RechargeMethod } from '@/api/mvc/recharge'
import { toApiError } from '@/api/errors'
import { Alert, Button, ButtonLink, Chips, Panel, QueryState } from '@/components/ui'
import { env } from '@/config/env'
import { paths } from '@/config/routes'
import { FocusHeader } from '@/components/layout/FocusHeader'
import { Page } from '@/components/layout/Page'
import styles from './MovieCardPage.module.css'

export default function RechargePage() {
  const plans = useQuery({ queryKey: ['recharge-plans'], queryFn: ({ signal }) => loadRechargePlans({ signal }), retry: false, staleTime: 0, enabled: env.mvcBookingHandoff })
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState<RechargeMethod | ''>('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  return (
    <>
      <FocusHeader back={{ to: paths.myCard, label: 'My Movie Card' }} />
      <Page title="Recharge Movie Card" bare size="narrow">
        <h1>Recharge Movie Card</h1>
        {!env.mvcBookingHandoff ? (
          <Alert tone="warning">Card recharge is not available online yet.</Alert>
        ) : (
          <QueryState query={plans}>
            {(data) => (
              <Panel edge="gold" className={styles.recharge}>
                <p className={styles.muted}>
                  Card balance <strong>{formatKWD(data.balance)}</strong>
                </p>
                <h2>Choose your amount</h2>
                <Chips label="Recharge amount" value={amount} options={data.plans.map((plan) => ({ value: plan, label: formatKWD(plan) }))} onChange={setAmount} />
                <h2>Payment method</h2>
                <Chips
                  label="Payment method"
                  value={method}
                  options={[
                    { value: 'knet' as const, label: 'KNET' },
                    { value: 'credit' as const, label: 'Credit Card' },
                  ]}
                  onChange={setMethod}
                />
                {error && <Alert tone="danger">{error}</Alert>}
                <div className={styles.actions}>
                  <Button
                    loading={busy}
                    disabled={!amount || !method}
                    onClick={() => {
                      if (!amount || !method || busy) return
                      setBusy(true)
                      setError('')
                      startRecharge({ amount, method, balance: data.balance }).catch((failure: unknown) => {
                        setError(toApiError(failure).message)
                        setBusy(false)
                      })
                    }}
                  >
                    {busy ? 'Redirecting…' : amount ? `Pay ${formatKWD(amount)}` : 'Make Payment'}
                  </Button>
                  <ButtonLink variant="secondary" to={paths.myCard}>
                    Cancel
                  </ButtonLink>
                </div>
                <p className={styles.muted}>You will be taken to the secure payment page of your bank. Your card is topped up once the payment is confirmed.</p>
              </Panel>
            )}
          </QueryState>
        )}
      </Page>
    </>
  )
}
