import { useEffect } from 'react'
import { Languages, Moon, Sun } from 'lucide-react'
import { useApplyTheme, useResolvedTheme } from '@/hooks/useTheme'
import { usePreferences } from '@/store/preferences'
import { LANGUAGE_SHORT, localeFor, useT } from '@/i18n'
import { cn, setFormatLocale } from '@/lib/utils'

/**
 * The two controls that follow a person rather than an account: how the app
 * looks, and what language it speaks.
 *
 * Both are toggles rather than menus. There are exactly two languages and, for
 * the purposes of a button, two appearances - a dropdown for that is a menu
 * standing where a switch belongs. The theme choice can still be 'system'; it
 * simply resolves to whichever of the two the device is currently asking for,
 * and toggling from there sets an explicit preference.
 */

/** Mounted once, high in the tree: applies the theme and the number locale. */
export function PreferencesEffects() {
  useApplyTheme()
  const language = usePreferences((s) => s.language)

  useEffect(() => {
    setFormatLocale(localeFor(language))
    document.documentElement.lang = language
  }, [language])

  return null
}

export function ThemeToggle({ className }: { className?: string }) {
  const { t } = useT()
  const toggleTheme = usePreferences((s) => s.toggleTheme)
  const resolved = useResolvedTheme()
  const dark = resolved === 'dark'

  return (
    <button
      onClick={toggleTheme}
      title={dark ? t('Switch to light mode') : t('Switch to dark mode')}
      aria-label={dark ? t('Switch to light mode') : t('Switch to dark mode')}
      className={cn(
        'flex h-9 w-9 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-ink/[0.06] hover:text-ink',
        className,
      )}
    >
      {dark ? <Sun size={16} /> : <Moon size={16} />}
    </button>
  )
}

export function LanguageToggle({ className }: { className?: string }) {
  const { t, lang } = useT()
  const toggleLanguage = usePreferences((s) => s.toggleLanguage)

  return (
    <button
      onClick={toggleLanguage}
      title={lang === 'en' ? t('Switch to Hindi') : t('Switch to English')}
      aria-label={lang === 'en' ? t('Switch to Hindi') : t('Switch to English')}
      className={cn(
        'flex h-9 items-center gap-1.5 rounded-full px-2.5 text-[12px] font-medium text-ink-soft transition-colors hover:bg-ink/[0.06] hover:text-ink',
        className,
      )}
    >
      <Languages size={15} />
      {/* Shows the language you are about to switch to, not the current one:
          a toggle labelled with its present state reads as a status light. */}
      {LANGUAGE_SHORT[lang === 'en' ? 'hi' : 'en']}
    </button>
  )
}

/** Both together, for a nav bar or a sidebar footer. */
export function PreferenceToggles({ className }: { className?: string }) {
  return (
    <div className={cn('flex items-center gap-0.5', className)}>
      <LanguageToggle />
      <ThemeToggle />
    </div>
  )
}
