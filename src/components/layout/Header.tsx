import { Crown, Globe, Menu, User } from 'lucide-react'
import { useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router'
import { ProfileAvatar } from './ProfileAvatar'
import { useAuth } from '@/features/auth/useAuth'
import logo from '@/assets/sky-logo.png'
import { Button, ButtonLink, ConfirmDialog } from '@/components/ui'
import { cx } from '@/components/ui/cx'
import { primaryNav } from '@/config/navigation'
import { features } from '@/config/features'
import { paths } from '@/config/routes'
import { setLanguage, translate, useLanguage } from '@/lib/language'
import { Container } from './Container'
import styles from './Header.module.css'

export function LanguageButton() {
  const language = useLanguage()
  if (!features.languageSwitcher) return null
  const next = language === 'ar' ? 'en' : 'ar'
  return (
    <Button
      variant="ghost"
      className={styles.language}
      aria-label={language === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'}
      onClick={() => setLanguage(next)}
    >
      <Globe size={14} aria-hidden="true" />
      <span className={language === 'en' ? styles.on : undefined}>EN</span> /{' '}
      <span lang="ar" className={language === 'ar' ? styles.on : undefined}>
        العربية
      </span>
    </Button>
  )
}

/** `confirmLeave` asks before leaving a screen that holds unsaved choices. */
export function Brand({ confirmLeave }: { confirmLeave?: string }) {
  const navigate = useNavigate()
  const [asking, setAsking] = useState(false)
  return (
    <>
      <Link
        to={paths.home}
        className={styles.brand}
        aria-label="SKY Cinemas, go to the home page"
        onClick={(event) => {
          if (!confirmLeave) return
          event.preventDefault()
          setAsking(true)
        }}
      >
        <img src={logo} alt="" className={styles.logo} />
      </Link>
      {confirmLeave && (
        <ConfirmDialog
          open={asking}
          title="Leave your booking?"
          message={confirmLeave}
          confirmLabel="Go to Home"
          onCancel={() => setAsking(false)}
          onConfirm={() => {
            setAsking(false)
            void navigate(paths.home)
          }}
        />
      )}
    </>
  )
}

export function Header() {
  const { pathname } = useLocation()
  // Remembering where the menu was opened closes it on any navigation.
  const [openedAt, setOpenedAt] = useState<string | null>(null)
  const open = openedAt === pathname
  const { isAuthenticated } = useAuth()
  const language = useLanguage()
  const t = (text: string) => translate(language, text)

  return (
    <header className={styles.header}>
      <Container size="wide" className={styles.bar}>
        <Brand />
        <Button
          variant="ghost"
          className={styles.toggle}
          aria-expanded={open}
          aria-controls="primary-navigation"
          onClick={() => setOpenedAt(open ? null : pathname)}
        >
          <Menu size={18} aria-hidden="true" /> {t('Menu')}
        </Button>

        <nav id="primary-navigation" aria-label="Main" className={cx(styles.nav, open && styles.open)}>
          <ul className={styles.list}>
            {primaryNav.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.to === paths.home}
                  className={({ isActive }) =>
                    cx(styles.link, item.highlight && styles.highlight, isActive && styles.active)
                  }
                >
                  {item.highlight && <Crown size={18} aria-hidden="true" />}
                  {t(item.label)}
                </NavLink>
              </li>
            ))}
          </ul>
          <div className={styles.actions}>
            <LanguageButton />
            {isAuthenticated ? (
              <ProfileAvatar />
            ) : (
              <ButtonLink variant="secondary" to={paths.login}>
                <User size={15} aria-hidden="true" />
                {t('Login / Signup')}
              </ButtonLink>
            )}
          </div>
        </nav>
      </Container>
    </header>
  )
}
