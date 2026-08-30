/**
 * Google Maps, when there is a key for it.
 *
 * The key lives in `.env.local`, which is gitignored, and is read through Vite
 * at build time. With no key the app is not degraded so much as unchanged: it
 * falls back to the MapLibre basemap on committed tiles and to the geometric
 * distance estimate, both of which work offline and cannot fail on stage.
 *
 * A key in a client-only build is visible to anyone who opens the bundle
 * (docs/adr/0002 - there is no server to hide it behind). Restrict it by HTTP
 * referrer in the Google console; that is the whole of the protection available
 * and it is worth doing before the key goes anywhere public.
 */

// `import.meta.env` is a Vite build-time substitution and is simply absent
// under plain Node, which is where the check scripts run. Optional access keeps
// those scripts on the no-key path rather than crashing on module load.
const KEY = import.meta.env?.VITE_GOOGLE_MAPS_API_KEY as string | undefined

export function googleMapsKey(): string | null {
  const key = KEY?.trim()
  return key ? key : null
}

export function hasGoogleMaps(): boolean {
  return googleMapsKey() !== null
}

let loader: Promise<typeof google.maps> | null = null

/**
 * Loads the Maps JS API once, and only if somebody actually needs it.
 *
 * Rejects rather than hanging when the key is absent or the script fails, so
 * every caller has a fallback path it is forced to write.
 */
export function loadGoogleMaps(): Promise<typeof google.maps> {
  if (loader) return loader

  const key = googleMapsKey()
  if (!key) return Promise.reject(new Error('No Google Maps key configured'))
  if (typeof window === 'undefined') return Promise.reject(new Error('No browser'))

  loader = new Promise((resolve, reject) => {
    const existing = window.google?.maps
    if (existing) {
      resolve(existing)
      return
    }
    const script = document.createElement('script')
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&libraries=routes`
    script.async = true
    script.onload = () => {
      const maps = window.google?.maps
      if (maps) resolve(maps)
      else reject(new Error('Google Maps loaded without a maps namespace'))
    }
    script.onerror = () => reject(new Error('Google Maps failed to load'))
    document.head.appendChild(script)
  })

  return loader
}
