import type {
  AggregationResult,
  Kilograms,
  Party,
  Place,
  PooledRequest,
  TransportRequest,
  Vehicle,
} from '@/types/domain'
import { centroid, haversineKm, optimiseRoute, roadDistanceKm } from './geo'

/** How far FarmApp will send a truck off its line to collect a partner lot. */
export const POOLING_RADIUS_KM = 18

export interface AggregationInput {
  own: TransportRequest
  pool: TransportRequest[]
  partiesById: Map<string, Party>
  vehicle: Vehicle
  destination: Place
}

/**
 * Load Aggregation. Pools other farmers' open Transport Requests into one trip,
 * bounded by vehicle capacity, a pickup radius and an overlapping time window.
 *
 * This runs against the live pool of open requests, not a fixed list - change
 * the crop, the weight or the hour and different neighbours come back, which is
 * the whole point of the feature.
 */
export function aggregate(input: AggregationInput): AggregationResult {
  const { own, pool, partiesById, vehicle, destination } = input

  const candidates = pool
    .filter((r) => r.id !== own.id && r.status === 'open')
    .filter((r) => windowsOverlap(own, r))
    .map((request) => ({
      request,
      farmerName: partiesById.get(request.farmerId)?.name ?? 'Nearby farmer',
      distanceFromYouKm: roadDistanceKm(own.pickup, request.pickup),
    }))
    .filter((c) => c.distanceFromYouKm <= POOLING_RADIUS_KM)
    // Nearest first: every added kilometre of detour is a kilometre everyone pays for.
    .sort((a, b) => a.distanceFromYouKm - b.distanceFromYouKm)

  const partners: PooledRequest[] = []
  let weight: Kilograms = own.weightKg
  for (const candidate of candidates) {
    if (weight + candidate.request.weightKg > vehicle.capacityKg) continue
    partners.push(candidate)
    weight += candidate.request.weightKg
    // A trip with too many gates spends its saving on pickup time.
    if (partners.length >= 4) break
  }

  const soloRoute = optimiseRoute(own.pickup, [], destination, vehicle.fuelKmPerLitre)
  const soloCost = vehicleCost(vehicle, soloRoute.distanceKm)

  const pooledRoute = optimiseRoute(
    own.pickup,
    partners.map((p) => p.request.pickup),
    destination,
    vehicle.fuelKmPerLitre,
  )
  const pooledTotal = vehicleCost(vehicle, pooledRoute.distanceKm)
  const yourSharePct = own.weightKg / weight
  const pooledCost = pooledTotal * yourSharePct

  return {
    partners,
    totalWeightKg: weight,
    yourSharePct,
    collectionPoint: partners.length ? collectionPoint(own, partners) : null,
    soloCost,
    pooledCost,
    saving: soloCost - pooledCost,
  }
}

export function vehicleCost(vehicle: Vehicle, distanceKm: number): number {
  return vehicle.fixedCharge + vehicle.ratePerKm * distanceKm
}

function windowsOverlap(a: TransportRequest, b: TransportRequest): boolean {
  return (
    new Date(a.windowStart) < new Date(b.windowEnd) && new Date(b.windowStart) < new Date(a.windowEnd)
  )
}

/**
 * Where the pooled lots meet. The centroid of the pickups, named after whichever
 * pickup sits closest to it, because a farmer needs a place name rather than a
 * pair of coordinates.
 */
function collectionPoint(own: TransportRequest, partners: PooledRequest[]): Place {
  const points = [own.pickup, ...partners.map((p) => p.request.pickup)]
  const c = centroid(points)
  let nearest = points[0]
  let best = Infinity
  for (const p of points) {
    const d = haversineKm(c, p)
    if (d < best) {
      best = d
      nearest = p
    }
  }
  return { ...nearest, lat: c.lat, lng: c.lng, name: `Near ${nearest.name}` }
}
