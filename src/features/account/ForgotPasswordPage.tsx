import { FocusHeader } from '@/components/layout/FocusHeader'
import { Page } from '@/components/layout/Page'
import { paths } from '@/config/routes'
import { PasswordPanel } from './PasswordPanel'

export default function ForgotPasswordPage() {
  return (
    <>
      <FocusHeader back={{ to: paths.login, label: 'Sign In' }} />
      <Page title="Password Recovery" bare size="narrow">
        <PasswordPanel initial="forgot" />
      </Page>
    </>
  )
}
