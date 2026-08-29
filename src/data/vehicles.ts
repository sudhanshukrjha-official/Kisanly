import type { VehicleClass } from '@/types/domain'

/**
 * Vehicle classes and the hire rates estimates are built from.
 *
 * These rates are the reference used before any transporter has quoted, and the
 * interface always says so. The moment a real quote is accepted, the quoted
 * price replaces the estimate everywhere.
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

/** The smallest class that can carry a load, for pre-quote estimates. */
export function classFor(weightKg: number): VehicleClass {
  return (
    VEHICLE_CLASSES.filter((v) => !v.refrigerated).find((v) => v.capacityKg >= weightKg) ??
    VEHICLE_CLASSES[2]
  )
}

export function hireCost(vc: VehicleClass, distanceKm: number): number {
  return vc.fixedCharge + vc.ratePerKm * distanceKm
}
