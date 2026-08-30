import { useCallback } from 'react'
import { usePreferences, type Language } from '@/store/preferences'
import { HI } from './hi'

/**
 * Translation.
 *
 * Keyed by the English sentence rather than by a dotted code. That choice is
 * deliberate and has one large consequence: a string with no entry in the
 * dictionary renders as English rather than as `screens.lots.emptyTitle`. A
 * half-translated app is inevitable at this size, and this is the failure mode
 * that stays usable.
 *
 * No i18n library. The app is offline-first with a committed price snapshot and
 * committed map tiles; a runtime loader fetching locale bundles would be the
 * only thing on the page that could fail to arrive.
 */

type Dictionary = Record<string, string>

const DICTIONARIES: Record<Language, Dictionary> = {
  en: {},
  hi: HI,
}

/** Substitutes {name} placeholders. Values are already-formatted strings. */
function interpolate(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template
  return template.replace(/\{(\w+)\}/g, (whole, key: string) =>
    key in vars ? String(vars[key]) : whole,
  )
}

export function translate(
  language: Language,
  key: string,
  vars?: Record<string, string | number>,
): string {
  const hit = DICTIONARIES[language][key]
  return interpolate(hit ?? key, vars)
}

export type TFunction = (key: string, vars?: Record<string, string | number>) => string

/**
 * The hook every screen uses.
 *
 * Returns `lang` alongside `t` because a handful of places need the language
 * itself - date formatting, and the one or two spots where Hindi needs a
 * different element order rather than a different sentence.
 */
export function useT(): { t: TFunction; lang: Language } {
  const lang = usePreferences((s) => s.language)
  const t = useCallback<TFunction>((key, vars) => translate(lang, key, vars), [lang])
  return { t, lang }
}

/** The Intl locale that matches the chosen language. */
export function localeFor(language: Language): string {
  return language === 'hi' ? 'hi-IN' : 'en-IN'
}

export const LANGUAGE_LABEL: Record<Language, string> = {
  en: 'English',
  hi: 'हिन्दी',
}

/** The short form for a two-state toggle: shows what you would switch to. */
export const LANGUAGE_SHORT: Record<Language, string> = {
  en: 'EN',
  hi: 'हि',
}
