import type {
  Kilograms,
  Kilometres,
  Place,
  RouteResult,
  Rupees,
  Trip,
  TripEconomics,
  TripMember,
  VehicleClass,
} from '@/types/domain'
import { optimiseRoute, roadDistanceKm } from './geo'
import { POOL_PICKUP_CHARGE, POOL_RATE_PER_KG_KM } from '@/data/vehicles'

/**
 * A trip once it exists: what it is carrying, where it must go to collect it,
 * what that costs the transporter, and when it has to leave.
 *
 * There is no bill-splitting here and there never should be again. Each member
 * pays the price fixed when their request was published, on their own weight
 * over their own distance (docs/adr/0007). The gap between what the members pay
 * and what the route costs is the transporter's margin, and their risk.
 */

export function loadedKg(trip: Trip): Kilograms {
  return trip.members.reduce((s, m) => s + m.weightKg, 0)
}

export function remainingKg(trip: Trip): Kilograms {
  return Math.max(0, trip.capacityKg - loadedKg(trip))
}

export function revenue(trip: Trip): Rupees {
  return trip.members.reduce((s, m) => s + m.price, 0)
}

/**
 * The route a vehicle runs to collect these pickups and reach the mandi.
 *
 * Recomputed from scratch whenever the membership changes. It is cheap, and a
 * route stored against a stale member list is the kind of thing that quietly
 * misprices a trip for a week.
 */
export function collectingRoute(
  pickups: Place[],
  destination: Place,
  fuelKmPerLitre: number,
): RouteResult {
  if (!pickups.length) {
    return { stops: [destination], legs: [], distanceKm: 0, durationMin: 0, fuelCost: 0 }
  }
  const [first, ...rest] = pickups
  return optimiseRoute(first, rest, destination, fuelKmPerLitre)
}

/** What the vehicle costs to run this route, at its published hire rate. */
export function tripCost(vc: VehicleClass, route: RouteResult): Rupees {
  if (route.distanceKm <= 0) return 0
  return vc.fixedCharge + vc.ratePerKm * route.distanceKm
}

/**
 * The latest a trip may leave: the earliest window end among its members.
 *
 * Accepting a request with a tighter window pulls this forward, and the days it
 * costs are usually a larger loss to the transporter than the capacity is a
 * gain. That is the number the accept screen has to put in front of them.
 */
export function departByFor(members: Pick<TripMember, 'windowEnd'>[]): string | undefined {
  if (!members.length) return undefined
  return members.map((m) => m.windowEnd).sort()[0]
}

/**
 * The weight this trip must carry to stop losing money on its current route.
 *
 * The pickup charges already collected come off the cost first: they are paid
 * per lot rather than per kilogram, so they are not something more weight has
 * to cover. What is left has to come from carriage, and members pay carriage on
 * their own distances - so we use the mean distance of the lots already aboard,
 * falling back to the route itself when the trip is empty. An approximation,
 * and shown as one.
 */
export function breakEvenKg(trip: Trip, vc: VehicleClass): Kilograms {
  const cost = tripCost(vc, trip.route)
  if (cost <= 0) return 0
  const pickupsCollected = trip.members.length * POOL_PICKUP_CHARGE
  const toCoverByCarriage = Math.max(0, cost - pickupsCollected)
  const distances = trip.members.map((m) => m.distanceKm).filter((d) => d > 0)
  const reference = distances.length
    ? distances.reduce((s, d) => s + d, 0) / distances.length
    : trip.route.distanceKm
  if (reference <= 0) return 0
  return toCoverByCarriage / (POOL_RATE_PER_KG_KM * reference)
}

export function tripEconomics(trip: Trip, vc: VehicleClass): TripEconomics {
  const cost = tripCost(vc, trip.route)
  const earned = revenue(trip)
  const loaded = loadedKg(trip)
  return {
    revenue: earned,
    cost,
    margin: earned - cost,
    loadedKg: loaded,
    capacityKg: trip.capacityKg,
    fillFraction: trip.capacityKg > 0 ? loaded / trip.capacityKg : 0,
    breakEvenKg: breakEvenKg(trip, vc),
    departBy: trip.departBy,
  }
}

/** Whether a lot fits in what is left of a trip. Capacity reserves on acceptance. */
export function fits(trip: Trip, weightKg: Kilograms): boolean {
  return weightKg <= remainingKg(trip)
}

/** How far a pickup sits from a lane's base, which is what the radius bounds. */
export function distanceFromBaseKm(base: Place, pickup: Place): Kilometres {
  return roadDistanceKm(base, pickup)
}

export { roadDistanceKm }
