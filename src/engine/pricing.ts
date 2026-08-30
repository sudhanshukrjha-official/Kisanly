import type { Kilograms, Kilometres, Rupees, TransportType, VehicleClass } from '@/types/domain'
import { POOL_PICKUP_CHARGE, POOL_RATE_PER_KG_KM, classFor, hireCost, poolCost } from '@/data/vehicles'

/**
 * What transport costs, decided before anybody has been asked.
 *
 * The platform fixes the price and transporters accept or decline it
 * (docs/adr/0006), so both figures have to exist at the moment a farmer is
 * choosing - before a lane has matched, before a vehicle is known. That rules
 * out anything route-derived, which is why Pool is priced on the farmer's own
 * weight over their own distance and nobody else's (docs/adr/0007).
 *
 *   Dedicated = fixedCharge + ratePerKm x distance                (flat in weight)
 *   Pool      = pickupCharge + poolRate x weight x distance       (linear in weight)
 *
 * Both are two-part for the same reason: a vehicle costs something to turn out
 * and something to run. Dedicated buys the whole vehicle, so its price does not
 * move with the load. Pool buys one stop and some space, so it does. The two
 * cross, and the crossover is reported rather than hidden.
 */

export interface DedicatedPrice {
  type: 'dedicated'
  price: Rupees
  vehicleClass: VehicleClass
  fixedCharge: Rupees
  runningCharge: Rupees
  distanceKm: Kilometres
}

export interface PoolPrice {
  type: 'pool'
  price: Rupees
  /** The vehicle coming to this farmer's gate at all. */
  pickupCharge: Rupees
  /** The weight-and-distance part, on top of the pickup charge. */
  carriageCharge: Rupees
  ratePerKgKm: Rupees
  weightKg: Kilograms
  distanceKm: Kilometres
}

export interface TransportPricing {
  dedicated: DedicatedPrice
  pool: PoolPrice
  /** Whichever costs less on transport alone. Net Realization may disagree. */
  cheaperOnPrice: TransportType
  /** How much less, in rupees. Never negative. */
  priceGap: Rupees
  /**
   * The weight at which the two prices meet on this route. Below it pool is
   * cheaper; above it the farmer is paying for space they may as well own.
   */
  crossoverKg: Kilograms
}

export function priceDedicated(weightKg: Kilograms, distanceKm: Kilometres): DedicatedPrice {
  const vehicleClass = classFor(weightKg)
  return {
    type: 'dedicated',
    price: hireCost(vehicleClass, distanceKm),
    vehicleClass,
    fixedCharge: vehicleClass.fixedCharge,
    runningCharge: vehicleClass.ratePerKm * distanceKm,
    distanceKm,
  }
}

export function pricePool(weightKg: Kilograms, distanceKm: Kilometres): PoolPrice {
  return {
    type: 'pool',
    price: poolCost(weightKg, distanceKm),
    pickupCharge: POOL_PICKUP_CHARGE,
    carriageCharge: POOL_RATE_PER_KG_KM * weightKg * distanceKm,
    ratePerKgKm: POOL_RATE_PER_KG_KM,
    weightKg,
    distanceKm,
  }
}

/**
 * The weight where pool stops being the cheaper option on this route.
 *
 * The vehicle class is taken from the lot being priced, so this is the
 * crossover for a lot of roughly that size rather than a universal constant.
 */
export function crossoverKg(weightKg: Kilograms, distanceKm: Kilometres): Kilograms {
  if (distanceKm <= 0) return 0
  const dedicated = priceDedicated(weightKg, distanceKm).price
  // The pickup charge is paid whatever the weight, so it comes off the top
  // before the per-kilogram part is solved for.
  return Math.max(0, (dedicated - POOL_PICKUP_CHARGE) / (POOL_RATE_PER_KG_KM * distanceKm))
}

export function priceTransport(weightKg: Kilograms, distanceKm: Kilometres): TransportPricing {
  const dedicated = priceDedicated(weightKg, distanceKm)
  const pool = pricePool(weightKg, distanceKm)
  return {
    dedicated,
    pool,
    cheaperOnPrice: pool.price <= dedicated.price ? 'pool' : 'dedicated',
    priceGap: Math.abs(dedicated.price - pool.price),
    crossoverKg: crossoverKg(weightKg, distanceKm),
  }
}

export function priceFor(
  type: TransportType,
  weightKg: Kilograms,
  distanceKm: Kilometres,
): Rupees {
  return type === 'pool' ? pricePool(weightKg, distanceKm).price : priceDedicated(weightKg, distanceKm).price
}

/**
 * Rates actually realised on completed trips.
 *
 * Displayed beside the published rate and never blended into it: a price that
 * moves for reasons the farmer cannot see is worse than a stale one, and on the
 * first few trips it would be noise (docs/adr/0007). The sample count travels
 * with the figure so the interface can say how thin it is.
 */
export interface ObservedRate {
  ratePerKgKm: Rupees
  samples: number
  /** Difference from the published Pool Rate, as a fraction. */
  driftFromPublished: number
}

export interface RateSample {
  revenue: Rupees
  kgKm: number
}

export function observedRate(samples: RateSample[]): ObservedRate | null {
  const usable = samples.filter((s) => s.kgKm > 0)
  if (!usable.length) return null
  // Compare like with like: the published rate covers carriage only, so the
  // pickup charge comes out of the realised revenue before the division.
  const revenue = usable.reduce((s, x) => s + Math.max(0, x.revenue - POOL_PICKUP_CHARGE), 0)
  const kgKm = usable.reduce((s, x) => s + x.kgKm, 0)
  const rate = revenue / kgKm
  return {
    ratePerKgKm: rate,
    samples: usable.length,
    driftFromPublished: (rate - POOL_RATE_PER_KG_KM) / POOL_RATE_PER_KG_KM,
  }
}
