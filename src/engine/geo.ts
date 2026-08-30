import type { GeoPoint, Kilometres, Place, RouteLeg, RouteResult } from '@/types/domain'
import { cachedRoadKm } from './distance-cache'

const EARTH_RADIUS_KM = 6371

/**
 * Straight-line distance. Real roads are longer, so callers use `roadDistance`
 * for anything a farmer will see or be charged for.
 */
export function haversineKm(a: GeoPoint, b: GeoPoint): Kilometres {
  const toRad = (d: number) => (d * Math.PI) / 180
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const lat1 = toRad(a.lat)
  const lat2 = toRad(b.lat)
  const h =
    Math.sin(dLat / 2) ** 2 + Math.sin(dLng / 2) ** 2 * Math.cos(lat1) * Math.cos(lat2)
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h))
}

/**
 * Road distances in this terrain run roughly a quarter longer than the crow
 * flies. One constant, applied everywhere, so no screen can disagree with
 * another about how far apart two places are.
 */
export const ROAD_WINDING_FACTOR = 1.25

/**
 * How far apart two places are by road.
 *
 * A measured distance if the Google-fed cache has one for this pair, and the
 * geometric estimate otherwise. Deliberately synchronous: every price and every
 * mandi ranking is built on this, and threading a promise through that chain
 * would turn a calculation into an I/O graph for a number the app can already
 * approximate well (see src/engine/distance-cache.ts).
 */
export function roadDistanceKm(a: GeoPoint, b: GeoPoint): Kilometres {
  return cachedRoadKm(a, b) ?? haversineKm(a, b) * ROAD_WINDING_FACTOR
}

/** Average speed on district roads with a loaded vehicle. */
export const AVERAGE_SPEED_KMPH = 34

export function travelMinutes(distanceKm: Kilometres): number {
  return (distanceKm / AVERAGE_SPEED_KMPH) * 60
}

/** Minutes lost at each farm gate loading a lot. */
export const PICKUP_MINUTES = 12

export const DIESEL_PRICE_PER_LITRE = 96

export function centroid(points: GeoPoint[]): GeoPoint {
  const lat = points.reduce((s, p) => s + p.lat, 0) / points.length
  const lng = points.reduce((s, p) => s + p.lng, 0) / points.length
  return { lat, lng }
}

/**
 * Order the pickups, then run the trip to the destination.
 *
 * Nearest-neighbour from the vehicle's current position, then 2-opt until no
 * swap improves it. With at most a handful of pickups this is exact in
 * practice and takes microseconds, which is what makes ADR 0001 affordable:
 * we can afford to route every candidate mandi rather than approximate.
 */
export function optimiseRoute(
  start: Place,
  pickups: Place[],
  destination: Place,
  fuelKmPerLitre: number,
): RouteResult {
  let order = nearestNeighbourOrder(start, pickups)
  order = twoOpt(start, order, destination)

  const stops = [start, ...order, destination]
  const legs: RouteLeg[] = []
  for (let i = 0; i < stops.length - 1; i++) {
    const distanceKm = roadDistanceKm(stops[i], stops[i + 1])
    legs.push({
      from: stops[i],
      to: stops[i + 1],
      distanceKm,
      durationMin: travelMinutes(distanceKm),
    })
  }

  const distanceKm = legs.reduce((s, l) => s + l.distanceKm, 0)
  const drivingMin = legs.reduce((s, l) => s + l.durationMin, 0)
  const durationMin = drivingMin + order.length * PICKUP_MINUTES

  return {
    stops,
    legs,
    distanceKm,
    durationMin,
    fuelCost: (distanceKm / fuelKmPerLitre) * DIESEL_PRICE_PER_LITRE,
  }
}

function nearestNeighbourOrder(start: Place, pickups: Place[]): Place[] {
  const remaining = [...pickups]
  const order: Place[] = []
  let current: Place = start
  while (remaining.length) {
    let best = 0
    let bestDistance = Infinity
    for (let i = 0; i < remaining.length; i++) {
      const d = haversineKm(current, remaining[i])
      if (d < bestDistance) {
        bestDistance = d
        best = i
      }
    }
    current = remaining[best]
    order.push(current)
    remaining.splice(best, 1)
  }
  return order
}

function twoOpt(start: Place, order: Place[], destination: Place): Place[] {
  if (order.length < 3) return order
  let best = [...order]
  let improved = true
  while (improved) {
    improved = false
    for (let i = 0; i < best.length - 1; i++) {
      for (let j = i + 1; j < best.length; j++) {
        const candidate = [...best.slice(0, i), ...best.slice(i, j + 1).reverse(), ...best.slice(j + 1)]
        if (pathLength(start, candidate, destination) < pathLength(start, best, destination) - 1e-9) {
          best = candidate
          improved = true
        }
      }
    }
  }
  return best
}

function pathLength(start: Place, order: Place[], destination: Place): number {
  const stops = [start, ...order, destination]
  let total = 0
  for (let i = 0; i < stops.length - 1; i++) total += haversineKm(stops[i], stops[i + 1])
  return total
}
