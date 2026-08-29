import type {
  GeoPoint,
  Kilograms,
  Kilometres,
  Place,
  Rupees,
  Trip,
  TripMember,
} from '@/types/domain'
import { haversineKm, optimiseRoute, roadDistanceKm, ROAD_WINDING_FACTOR } from './geo'

/**
 * Everything about a trip once it exists: how far off its line a new pickup
 * would take it, what it costs when another lot joins, and how the bill is
 * split.
 *
 * This replaces the old automatic pooling over a synthetic population. Pooling
 * now happens because a real farmer saw a real truck with room on it and asked
 * to join - see docs/adr/0005.
 */

/** How far off a trip's line FarmApp will still offer it to a farmer. */
export const JOIN_CORRIDOR_KM = 25

export function loadedKg(trip: Trip): Kilograms {
  return trip.members.reduce((s, m) => s + m.weightKg, 0)
}

export function remainingKg(trip: Trip): Kilograms {
  return Math.max(0, trip.capacityKg - loadedKg(trip))
}

export function leadMember(trip: Trip): TripMember | undefined {
  return trip.members.find((m) => m.isLead) ?? trip.members[0]
}

/** Perpendicular distance from a point to a segment, in kilometres. */
function distanceToSegmentKm(p: GeoPoint, a: GeoPoint, b: GeoPoint): Kilometres {
  // Good enough at district scale: treat lat/lng as planar after scaling lng.
  const scale = Math.cos((p.lat * Math.PI) / 180)
  const px = p.lng * scale
  const py = p.lat
  const ax = a.lng * scale
  const ay = a.lat
  const bx = b.lng * scale
  const by = b.lat

  const dx = bx - ax
  const dy = by - ay
  const lengthSq = dx * dx + dy * dy
  const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lengthSq))
  const nearest = { lat: ay + t * dy, lng: (ax + t * dx) / scale }
  return haversineKm(p, nearest)
}

/** How close a trip's existing route already comes to a place. */
export function nearestApproachKm(trip: Trip, place: GeoPoint): Kilometres {
  let best = Infinity
  for (const leg of trip.route.legs) {
    best = Math.min(best, distanceToSegmentKm(place, leg.from, leg.to))
  }
  return best * ROAD_WINDING_FACTOR
}

/**
 * The route the trip would run if this pickup were added, and the extra
 * distance that costs. The new stop is inserted wherever it adds least.
 */
export function withExtraPickup(
  trip: Trip,
  pickup: Place,
  destination: Place,
  fuelKmPerLitre: number,
) {
  const pickups = trip.members.map((m) => m.pickup)
  const start = pickups[0] ?? pickup
  const rest = pickups.slice(1)

  const route = optimiseRoute(start, [...rest, pickup], destination, fuelKmPerLitre)
  return { route, detourKm: Math.max(0, route.distanceKm - trip.route.distanceKm) }
}

/**
 * Split a price across members by weight.
 *
 * Weight, not headcount: a farmer sending 200 kg should not pay the same as one
 * sending 1,200 kg on the same vehicle.
 */
export function splitByWeight(members: { weightKg: Kilograms }[], total: Rupees): Rupees[] {
  const totalWeight = members.reduce((s, m) => s + m.weightKg, 0)
  if (totalWeight === 0) return members.map(() => 0)
  return members.map((m) => (m.weightKg / totalWeight) * total)
}

/**
 * The rate charged for kilometres beyond the route that was quoted for.
 *
 * Deliberately the vehicle's running rate, not the agreed price divided by the
 * agreed distance. That average includes the fixed charge for turning the
 * vehicle out at all, which has already been paid once; billing a detour at the
 * average would charge for it twice.
 */
export function marginalRatePerKm(vehicleRatePerKm: Rupees): Rupees {
  return vehicleRatePerKm
}

/**
 * What each member pays.
 *
 * Two parts, and keeping them apart is the whole point:
 *
 *   1. The agreed price for the route as booked, split across everyone on board
 *      by weight. This is what falls when somebody joins.
 *   2. The detour each member personally caused, at the vehicle's running rate,
 *      paid by that member alone.
 *
 * Splitting the detour across everybody would mean the farmer who booked the
 * truck pays more because somebody else asked to be collected - which is the
 * opposite of the deal being offered.
 */
export function shareFor(
  members: { weightKg: Kilograms; detourKm: Kilometres }[],
  agreedPrice: Rupees,
  vehicleRatePerKm: Rupees,
): Rupees[] {
  const baseShares = splitByWeight(members, agreedPrice)
  return members.map((m, i) => baseShares[i] + m.detourKm * marginalRatePerKm(vehicleRatePerKm))
}

export interface JoinEconomics {
  /** What the joining farmer would pay: weight-share plus their own detour. */
  joinerShare: Rupees
  /** What the joining farmer would pay hiring their own vehicle. */
  joinerAlone: Rupees
  /** The detour portion of the joiner's bill, shown separately. */
  joinerDetourCharge: Rupees
  /** Total the existing members save between them. */
  savingForOthers: Rupees
  /** True when joining actually beats going alone. */
  worthwhile: boolean
  perMember: { member: TripMember; before: Rupees; after: Rupees }[]
}

export function joinEconomics(
  trip: Trip,
  joinerWeightKg: Kilograms,
  detourKm: Kilometres,
  vehicleRatePerKm: Rupees,
  joinerSoloCost: Rupees,
): JoinEconomics {
  const withJoiner = [
    ...trip.members.map((m) => ({ weightKg: m.weightKg, detourKm: m.detourKm })),
    { weightKg: joinerWeightKg, detourKm },
  ]
  const shares = shareFor(withJoiner, trip.agreedPrice, vehicleRatePerKm)
  const joinerShare = shares[shares.length - 1]

  const perMember = trip.members.map((member, i) => ({
    member,
    before: member.cost,
    after: shares[i],
  }))

  return {
    joinerShare,
    joinerAlone: joinerSoloCost,
    joinerDetourCharge: detourKm * marginalRatePerKm(vehicleRatePerKm),
    savingForOthers: perMember.reduce((s, p) => s + (p.before - p.after), 0),
    worthwhile: joinerShare < joinerSoloCost,
    perMember,
  }
}

/** Straight-line-ish road distance helper re-exported for callers of this module. */
export { roadDistanceKm }
