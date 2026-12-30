import { RefreshCw } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { captchaSrc, sendContact, validateContact, type ContactErrors, type ContactInput } from '@/api/mvc/contact'
import { Alert, TextField, useToast } from '@/components/ui'
import styles from './Content.module.css'

const empty: ContactInput = { name: '', email: '', mobile: '', subject: '', message: '', captcha: '' }

/**
 * State and submit for a form that goes through the old site's contact endpoint (saved in SQL and e-mailed to the cinema).
 * `compose` lets a form (the Services enquiry) fill the subject and message the server expects from its own fields.
 */
export function useEnquiry(compose?: (values: ContactInput) => ContactInput) {
  const notify = useToast()
  const [values, setValues] = useState<ContactInput>(empty)
  const [errors, setErrors] = useState<ContactErrors>({})
  const [nonce, setNonce] = useState(() => Date.now())
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState('')

  const set = (name: keyof ContactInput) => (value: string) => setValues((current) => ({ ...current, [name]: name === 'mobile' ? value.replace(/\D/g, '').slice(0, 10) : value }))
  const refresh = () => setNonce(Date.now())

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy) return
    const payload = compose ? compose(values) : values
    const found = validateContact(payload)
    setErrors(found)
    setFailure('')
    if (Object.keys(found).length > 0) return
    setBusy(true)
    const result = await sendContact(payload)
    setBusy(false)
    if (result.ok) {
      notify('Thanks for contacting. We will reach you shortly.', 'success')
      setValues(empty)
    } else {
      setFailure(result.message)
      if (result.kind === 'invalid_captcha') setErrors({ captcha: 'Enter the code from the new picture.' })
      setValues((current) => ({ ...current, captcha: '' }))
    }
    refresh()
  }

  // The picture and refresh button sit inside the field's own row, so they line up with the input box whatever is under it (hint or error).
  const captcha = (
    <TextField
      label="Security code"
      inputMode="numeric"
      autoComplete="off"
      maxLength={8}
      value={values.captcha}
      error={errors.captcha}
      onChange={(e) => set('captcha')(e.target.value)}
      required
      after={
        <span className={styles.captchaImage}>
          <img src={captchaSrc(nonce)} alt="Security code" width={120} height={40} />
          <button type="button" onClick={refresh} aria-label="Show a new code">
            <RefreshCw size={16} aria-hidden="true" />
          </button>
        </span>
      }
    />
  )
  const alert = failure ? <Alert tone="danger">{failure}</Alert> : null
  return { values, errors, set, submit, busy, captcha, alert }
}
