import type { VehicleClass } from '@/types/domain'

/**
 * Vehicle classes and the hire rates estimates are built from.
 *
 * These rates are the price of Dedicated Transport, not an estimate of one.
 * Transporters do not offer prices - the platform fixes them and a transporter
 * accepts or declines (docs/adr/0006) - so the published figure below is what
 * the farmer actually pays.
 */
export const VEHICLE_CLASSES: VehicleClass[] = [
  {
    kind: 'tempo',
    label: 'Tempo',
    capacityKg: 900,
    ratePerKm: 22,
    fixedCharge: 350,
    fuelKmPerLitre: 14,
    refrigerated: false,
  },
  {
    kind: 'mini-truck',
    label: 'Mini truck',
    capacityKg: 2000,
    ratePerKm: 31,
    fixedCharge: 500,
    fuelKmPerLitre: 10,
    refrigerated: false,
  },
  {
    kind: 'truck',
    label: 'Truck',
    capacityKg: 5000,
    ratePerKm: 44,
    fixedCharge: 800,
    fuelKmPerLitre: 6.5,
    refrigerated: false,
  },
  {
    kind: 'reefer',
    label: 'Refrigerated truck',
    capacityKg: 3500,
    ratePerKm: 62,
    fixedCharge: 1400,
    fuelKmPerLitre: 5.5,
    refrigerated: true,
  },
]

export const VEHICLE_CLASS_BY_KIND = new Map(VEHICLE_CLASSES.map((v) => [v.kind, v]))

export function vehicleClass(kind: VehicleClass['kind']): VehicleClass {
  const found = VEHICLE_CLASS_BY_KIND.get(kind)
  if (!found) throw new Error(`Unknown vehicle class ${kind}`)
  return found
}

/** The smallest class that can carry a load. Dedicated pricing starts here. */
export function classFor(weightKg: number): VehicleClass {
  return (
    VEHICLE_CLASSES.filter((v) => !v.refrigerated).find((v) => v.capacityKg >= weightKg) ??
    VEHICLE_CLASSES[2]
  )
}

/**
 * Distance here is the loaded route - pickups through to the mandi - and not the
 * run back to base. That is deliberate. At 10 km per litre and Rs96 diesel a
 * mini truck burns about Rs9.60 of fuel per kilometre, so a Rs31 per-kilometre
 * rate is already carrying roughly three times its fuel: the driver, the
 * maintenance and the empty return. Charging the return leg again on top would
 * bill it twice.
 */
export function hireCost(vc: VehicleClass, distanceKm: number): number {
  return vc.fixedCharge + vc.ratePerKm * distanceKm
}

/**
 * What Pool Transport costs a farmer: a pickup charge plus a rate on weight and
 * distance.
 *
 * Two parts, and it has to be two parts. A vehicle costs a fixed sum to turn
 * out at all plus a running cost per kilometre, so a single rupees-per-kg-per-km
 * rate cannot recover both: calibrate it for a 40 km run and a 15 km run needs
 * 75% of the vehicle full before it pays, while an 80 km run pays at 49%. The
 * transporter carries the fill risk (docs/adr/0007), and under a single rate
 * that risk swung wildly with a distance they did not choose.
 *
 * Splitting it fixes that. The pickup charge recovers the turnout; the rate
 * recovers the running cost. Break-even fill then lands at the same figure at
 * every distance, which is what makes the risk one a transporter can actually
 * price into a decision.
 *
 *   pickupCharge = fixedCharge / targetMembers
 *   ratePerKgKm  = ratePerKm x overhead / (breakEvenFill x capacity)
 *
 * The reference vehicle is the mini truck, because that is the class pooling
 * actually happens on: a tempo is too small to be worth sharing and a full
 * truck is a different business.
 */
export const POOL_REFERENCE_KIND: VehicleClass['kind'] = 'mini-truck'

/**
 * How much further a collecting route runs than a single farmer's direct trip.
 * A pooled vehicle zig-zags between pickups before it heads for the mandi.
 */
export const POOL_COLLECTION_OVERHEAD = 1.4

/**
 * The fill a transporter must reach before a pooled trip pays for itself. Set
 * below half-full deliberately: the transporter carries the fill risk alone, so
 * the tariff has to leave them a trip that works before the vehicle is packed.
 */
export const POOL_BREAK_EVEN_FILL = 0.55

/**
 * Lots on a pooled trip at that break-even fill. This is what the turnout cost
 * is divided across, so it is the one figure here that is a judgement about
 * how people actually use the thing rather than an arithmetic consequence.
 */
export const POOL_TARGET_MEMBERS = 4

function derivePickupCharge(): number {
  return vehicleClass(POOL_REFERENCE_KIND).fixedCharge / POOL_TARGET_MEMBERS
}

function derivePoolRate(): number {
  const vc = vehicleClass(POOL_REFERENCE_KIND)
  // Distance cancels: that is the whole point of splitting the tariff.
  return (vc.ratePerKm * POOL_COLLECTION_OVERHEAD) / (POOL_BREAK_EVEN_FILL * vc.capacityKg)
}

/** Rupees a farmer pays for the vehicle coming to their gate at all. */
export const POOL_PICKUP_CHARGE = derivePickupCharge()

/** Rupees per kilogram per kilometre, on top of the pickup charge. */
export const POOL_RATE_PER_KG_KM = derivePoolRate()

/** What a pooled lot costs: its own weight over its own distance. Nobody else's. */
export function poolCost(weightKg: number, distanceKm: number): number {
  return POOL_PICKUP_CHARGE + POOL_RATE_PER_KG_KM * weightKg * distanceKm
}
