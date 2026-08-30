import { create } from 'zustand'
import { persist } from 'zustand/middleware'

/**
 * Appearance and language, the two things a person sets once and expects the
 * app to remember.
 *
 * Kept out of the world store deliberately: these belong to the device and the
 * person holding it, not to the shared marketplace every account on this
 * browser sees. Switching from the farmer account to the transporter must not
 * flip the language back.
 */

export type ThemeChoice = 'light' | 'dark' | 'system'
export type Language = 'en' | 'hi'

interface PreferencesState {
  theme: ThemeChoice
  language: Language
  setTheme: (theme: ThemeChoice) => void
  toggleTheme: () => void
  setLanguage: (language: Language) => void
  toggleLanguage: () => void
}

export const usePreferences = create<PreferencesState>()(
  persist(
    (set, get) => ({
      // 'system' by default: somebody who has set their phone to dark at dusk
      // should not have to tell us as well.
      theme: 'system',
      language: 'en',
      setTheme: (theme) => set({ theme }),
      toggleTheme: () => set({ theme: resolveTheme(get().theme) === 'dark' ? 'light' : 'dark' }),
      setLanguage: (language) => set({ language }),
      toggleLanguage: () => set({ language: get().language === 'en' ? 'hi' : 'en' }),
    }),
    { name: 'farmapp.preferences.v1' },
  ),
)

/** What 'system' actually means right now. */
export function systemPrefersDark(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

export function resolveTheme(choice: ThemeChoice): 'light' | 'dark' {
  if (choice === 'system') return systemPrefersDark() ? 'dark' : 'light'
  return choice
}
