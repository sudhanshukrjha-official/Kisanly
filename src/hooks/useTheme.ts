import { useEffect, useSyncExternalStore } from 'react'
import { resolveTheme, systemPrefersDark, usePreferences } from '@/store/preferences'

/**
 * Puts the chosen theme on the document, and keeps it there.
 *
 * The attribute goes on `<html>` rather than a wrapper element so that anything
 * painting outside React's root - the browser's own scrollbar and overscroll
 * colour, by way of `color-scheme` - changes with it too.
 */
export function useApplyTheme() {
  const choice = usePreferences((s) => s.theme)
  const systemDark = useSystemDark()

  useEffect(() => {
    const resolved = choice === 'system' ? (systemDark ? 'dark' : 'light') : choice
    document.documentElement.dataset.theme = resolved
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', resolved === 'dark' ? '#0b1512' : '#f5f3ea')
  }, [choice, systemDark])
}

/**
 * Tracks the OS preference so a session left on 'system' follows the phone into
 * night mode without a reload.
 */
function useSystemDark(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      if (typeof window === 'undefined' || !window.matchMedia) return () => {}
      const query = window.matchMedia('(prefers-color-scheme: dark)')
      query.addEventListener('change', onChange)
      return () => query.removeEventListener('change', onChange)
    },
    () => systemPrefersDark(),
    () => false,
  )
}

/** Which theme is actually painted right now, whatever the choice was. */
export function useResolvedTheme(): 'light' | 'dark' {
  const choice = usePreferences((s) => s.theme)
  const systemDark = useSystemDark()
  return choice === 'system' ? (systemDark ? 'dark' : 'light') : resolveTheme(choice)
}
