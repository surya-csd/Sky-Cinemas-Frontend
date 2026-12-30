import { useSyncExternalStore } from 'react'

export type Language = 'en' | 'ar'

const key = 'sky-language'
const listeners = new Set<() => void>()

const read = (): Language => (localStorage.getItem(key) === 'ar' ? 'ar' : 'en')

/** Applies the choice to the document so fonts, direction and screen readers follow it. */
function apply(language: Language) {
  document.documentElement.lang = language
  document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr'
}

if (typeof document !== 'undefined') apply(read())

export function setLanguage(language: Language) {
  localStorage.setItem(key, language)
  apply(language)
  listeners.forEach((listener) => listener())
}

const subscribe = (listener: () => void) => (listeners.add(listener), () => void listeners.delete(listener))

export const useLanguage = () => useSyncExternalStore(subscribe, read, () => 'en' as Language)

/*
 * Arabic wording exists only for the shared navigation so far. Everything else stays in English until
 * the business supplies reviewed translations. These strings need a native speaker's review.
 */
const arabic: Record<string, string> = {
  Home: 'الرئيسية',
  Movies: 'الأفلام',
  Showtimes: 'مواعيد العرض',
  'Top 10 U.S. Movies': 'أفضل 10 أفلام أمريكية',
  VIP: 'في آي بي',
  'Movie Card': 'بطاقة السينما',
  Services: 'الخدمات',
  'Contact Us': 'اتصل بنا',
  'Login / Signup': 'تسجيل الدخول / حساب جديد',
  'My Account': 'حسابي',
  Menu: 'القائمة',
}

export const translate = (language: Language, text: string) => (language === 'ar' ? (arabic[text] ?? text) : text)
