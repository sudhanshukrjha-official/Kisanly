import type { GeoPoint } from '@/types/domain'
import { hasGoogleMaps, loadGoogleMaps } from '@/lib/maps'

/**
 * Real road distances, without making every price async.
 *
 * Pricing, ranking and routing all need a distance synchronously - a farmer
 * comparing six mandis is running the whole chain for each of them
 * (docs/adr/0001), and threading a promise through that would turn a pure
 * calculation into an I/O graph.
 *
 * So the cache is the seam. `cachedRoadKm` is synchronous and answers from
 * whatever it has; `warmRoadDistances` fills it in the background from the
 * Google Distance Matrix when a key is configured. Until it is filled - and
 * always, with no key - callers get the geometric estimate, which is what the
 * app has always used and is honest about.
 *
 * Place pairs come from a fixed registry of 36 villages and mandis, so the
 * cache saturates quickly and stays saturated across reloads.
 */

const STORAGE_KEY = 'farmapp.distances.v1'

type Cache = Record<string, number>

function loadCache(): Cache {
  if (typeof window === 'undefined') return {}
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as Cache) : {}
  } catch {
    return {}
  }
}

let cache: Cache = loadCache()

function persist() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cache))
  } catch {
    // Storage blocked. The cache still works for this session.
  }
}

/** Symmetric: the road back is the same road, near enough at district scale. */
function keyFor(a: GeoPoint, b: GeoPoint): string {
  const one = `${a.lat.toFixed(4)},${a.lng.toFixed(4)}`
  const two = `${b.lat.toFixed(4)},${b.lng.toFixed(4)}`
  return one < two ? `${one}|${two}` : `${two}|${one}`
}

/** A measured road distance for this pair, or null if we have never fetched it. */
export function cachedRoadKm(a: GeoPoint, b: GeoPoint): number | null {
  const hit = cache[keyFor(a, b)]
  return typeof hit === 'number' ? hit : null
}

export function cacheSize(): number {
  return Object.keys(cache).length
}

/** True when distances on screen are measured rather than estimated. */
export function isMeasured(a: GeoPoint, b: GeoPoint): boolean {
  return cachedRoadKm(a, b) !== null
}

const MAX_PER_REQUEST = 10

/**
 * Fill the cache for these pairs. Safe to call repeatedly: pairs already known
 * are skipped, and a failure leaves the estimate in place rather than throwing
 * into a render.
 */
export async function warmRoadDistances(
  origins: GeoPoint[],
  destinations: GeoPoint[],
): Promise<number> {
  if (!hasGoogleMaps()) return 0

  const wanted = origins.flatMap((o) =>
    destinations.filter((d) => cachedRoadKm(o, d) === null).map((d) => ({ o, d })),
  )
  if (!wanted.length) return 0

  let maps: typeof google.maps
  try {
    maps = await loadGoogleMaps()
  } catch {
    return 0
  }

  const service = new maps.DistanceMatrixService()
  let filled = 0

  for (let i = 0; i < origins.length; i += MAX_PER_REQUEST) {
    const originChunk = origins.slice(i, i + MAX_PER_REQUEST)
    for (let j = 0; j < destinations.length; j += MAX_PER_REQUEST) {
      const destChunk = destinations.slice(j, j + MAX_PER_REQUEST)

      const response = await new Promise<google.maps.DistanceMatrixResponse | null>((resolve) => {
        service.getDistanceMatrix(
          {
            origins: originChunk.map((p) => ({ lat: p.lat, lng: p.lng })),
            destinations: destChunk.map((p) => ({ lat: p.lat, lng: p.lng })),
            travelMode: maps.TravelMode.DRIVING,
          },
          (result, status) => resolve(status === maps.DistanceMatrixStatus.OK ? result : null),
        )
      }).catch(() => null)

      if (!response) continue

      response.rows.forEach((row, oi) => {
        row.elements.forEach((element, di) => {
          if (element.status !== 'OK' || !element.distance) return
          cache[keyFor(originChunk[oi], destChunk[di])] = element.distance.value / 1000
          filled++
        })
      })
    }
  }

  if (filled) persist()
  return filled
}

/** Wipes measured distances, so the app falls back to the estimate again. */
export function clearDistanceCache() {
  cache = {}
  persist()
}
