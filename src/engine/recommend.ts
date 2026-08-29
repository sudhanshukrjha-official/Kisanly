import type {
  CandidateMandi,
  Crop,
  HarvestLot,
  Mandi,
  MatchScore,
  Party,
  ScoredVehicle,
  TransportRequest,
  Vehicle,
} from '@/types/domain'
import { aggregate, vehicleCost } from './aggregation'
import { optimiseRoute, roadDistanceKm } from './geo'
import { assessSpoilage, averageTemperature } from './spoilage'
import { mandisTrading } from '@/data/prices'

/**
 * Net Realization, and the loop it sits inside.
 *
 *   Net Realization = Gross Revenue - Transport Cost - Loss Value
 *
 * Transport cost depends on who this lot pools with and on the route; the route
 * depends on which mandi is the destination; Loss Value depends on transit time,
 * which depends on the route. No term can be computed first.
 *
 * docs/adr/0001 records how we break it: we do not. Every candidate mandi is
 * evaluated end to end - its own aggregation, its own route, its own spoilage -
 * and the completed results are ranked. The figure shown for the winner is the
 * figure computed for the winner, and the losers can be displayed with their
 * real numbers rather than estimates.
 */

/** How many mandis get the full treatment. Kept small because cost is linear in it. */
export const CANDIDATE_LIMIT = 6

export interface RecommendInput {
  lot: HarvestLot
  crop: Crop
  request: TransportRequest
  pool: TransportRequest[]
  vehicles: Vehicle[]
  partiesById: Map<string, Party>
  /** Hour of day the lot would be dispatched, 0-23. */
  dispatchHour: number
}

export function rankMandis(input: RecommendInput): CandidateMandi[] {
  const { lot, crop, dispatchHour } = input

  const trading = mandisTrading(crop.commodity)
  if (!trading.length) return []

  // Nearest few, plus whoever is paying the most today - so the comparison always
  // contains the market a farmer would have picked on price alone.
  const byDistance = [...trading].sort(
    (a, b) => roadDistanceKm(lot.pickup, a.mandi.place) - roadDistanceKm(lot.pickup, b.mandi.place),
  )
  const highestPrice = [...trading].sort((a, b) => b.price.pricePerKg - a.price.pricePerKg)[0]
  const shortlist = dedupe([...byDistance.slice(0, CANDIDATE_LIMIT), highestPrice])

  const evaluated = shortlist.flatMap(({ mandi, price }) => {
    const best = bestVehicleFor(mandi, input)
    if (!best) return []

    const { vehicle, aggregation, route } = best
    const transitHours = route.durationMin / 60
    const spoilage = assessSpoilage({
      crop,
      transitHours,
      temperatureC: averageTemperature(dispatchHour, transitHours),
      refrigerated: vehicle.refrigerated,
    })

    const sellableKg = lot.weightKg * (1 - spoilage.spoilage)
    const grossRevenue = lot.weightKg * price.pricePerKg
    const lossValue = (lot.weightKg - sellableKg) * price.pricePerKg
    const transportCost = aggregation.pooledCost
    const netRealization = grossRevenue - transportCost - lossValue

    const candidate: CandidateMandi = {
      mandi,
      price,
      grossRevenue,
      route,
      transportCost,
      transportCostSolo: aggregation.soloCost,
      aggregation,
      spoilage,
      lossValue,
      netRealization,
      vehicle,
      rank: 0,
      recommended: false,
    }
    return [candidate]
  })

  evaluated.sort((a, b) => b.netRealization - a.netRealization)
  evaluated.forEach((c, i) => {
    c.rank = i + 1
    c.recommended = i === 0
  })
  return evaluated
}

/**
 * Within one candidate mandi, the vehicle choice is its own small optimisation:
 * a bigger truck pools more lots and splits its cost further, a reefer costs more
 * but loses less. We settle it the same way - evaluate each, keep the best net.
 */
function bestVehicleFor(mandi: Mandi, input: RecommendInput) {
  const { crop, request, pool, vehicles, partiesById, lot, dispatchHour } = input

  const price = mandisTrading(crop.commodity).find((t) => t.mandi.id === mandi.id)!.price

  let best: {
    vehicle: Vehicle
    aggregation: ReturnType<typeof aggregate>
    route: ReturnType<typeof optimiseRoute>
    net: number
  } | null = null

  for (const vehicle of vehicles) {
    if (vehicle.capacityKg < lot.weightKg) continue

    const aggregation = aggregate({
      own: request,
      pool,
      partiesById,
      vehicle,
      destination: mandi.place,
    })

    const route = optimiseRoute(
      request.pickup,
      aggregation.partners.map((p) => p.request.pickup),
      mandi.place,
      vehicle.fuelKmPerLitre,
    )

    const transitHours = route.durationMin / 60
    const spoilage = assessSpoilage({
      crop,
      transitHours,
      temperatureC: averageTemperature(dispatchHour, transitHours),
      refrigerated: vehicle.refrigerated,
    })
    const gross = lot.weightKg * price.pricePerKg
    const net = gross - aggregation.pooledCost - lot.weightKg * spoilage.spoilage * price.pricePerKg

    if (!best || net > best.net) best = { vehicle, aggregation, route, net }
  }

  return best
}

/** Vehicle Match Score. Distinct from the Equipment Match Score - see CONTEXT.md. */
export function scoreVehicle(
  vehicle: Vehicle,
  transporter: Party,
  weightKg: number,
  pickupDistanceKm: number,
  cost: number,
  cheapestCost: number,
): ScoredVehicle {
  const utilisation = weightKg / vehicle.capacityKg
  const factors = [
    {
      label: 'Capacity fit',
      weight: 0.3,
      // A truck three times too big is as wrong as one that is too small.
      score: clamp01(utilisation < 1 ? utilisation : 0),
      detail: `${Math.round(utilisation * 100)}% of a ${formatTonnes(vehicle.capacityKg)} vehicle`,
    },
    {
      label: 'Distance to pickup',
      weight: 0.2,
      score: clamp01(1 - pickupDistanceKm / 40),
      detail: `${pickupDistanceKm.toFixed(1)} km away`,
    },
    {
      label: 'Cost',
      weight: 0.3,
      score: clamp01(cheapestCost / Math.max(cost, 1)),
      detail: `₹${Math.round(cost)} for this trip`,
    },
    {
      label: 'Transporter rating',
      weight: 0.2,
      score: clamp01(transporter.trustScore / 100),
      detail: `Trust score ${transporter.trustScore}`,
    },
  ]
  return {
    vehicle,
    transporter,
    distanceKm: pickupDistanceKm,
    cost,
    match: weighted(factors),
  }
}

export function weighted(factors: MatchScore['factors']): MatchScore {
  const total = factors.reduce((s, f) => s + f.weight * f.score, 0)
  return { score: Math.round(total * 100), factors }
}

export function estimateVehicleCost(vehicle: Vehicle, distanceKm: number): number {
  return vehicleCost(vehicle, distanceKm)
}

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n))
}

function formatTonnes(kg: number): string {
  return kg >= 1000 ? `${(kg / 1000).toFixed(kg % 1000 ? 1 : 0)} t` : `${kg} kg`
}

function dedupe<T extends { mandi: Mandi }>(items: T[]): T[] {
  const seen = new Set<string>()
  return items.filter((i) => {
    if (seen.has(i.mandi.id)) return false
    seen.add(i.mandi.id)
    return true
  })
}
