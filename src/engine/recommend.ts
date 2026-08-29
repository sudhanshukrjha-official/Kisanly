import type { CandidateMandi, Crop, HarvestLot, Rupees } from '@/types/domain'
import { optimiseRoute, roadDistanceKm } from './geo'
import { assessSpoilage, averageTemperature } from './spoilage'
import { mandisTrading } from '@/data/prices'
import { classFor, hireCost } from '@/data/vehicles'

/**
 * Net Realization, and the loop it sits inside.
 *
 *   Net Realization = Gross Revenue - Transport Cost - Loss Value
 *
 * Transport cost depends on the route; the route depends on which mandi is the
 * destination; Loss Value depends on transit time, which depends on the route.
 * No term can be computed first.
 *
 * docs/adr/0001 records how we break it: we do not. Every candidate mandi is
 * evaluated end to end - its own route, its own spoilage - and the completed
 * results are ranked.
 *
 * Before a transporter has quoted, transport is estimated from the published
 * hire rate for the smallest vehicle that fits the lot, and every figure
 * derived from it is marked as an estimate. An accepted quote replaces it.
 */

/** How many mandis get the full treatment. Cost is linear in this. */
export const CANDIDATE_LIMIT = 6

export interface RecommendInput {
  lot: Pick<HarvestLot, 'weightKg' | 'pickup'>
  crop: Crop
  /** Hour of day the lot would be dispatched, 0-23. */
  dispatchHour: number
  /** An agreed price, when one exists. Otherwise the hire rate is used. */
  agreedPrice?: Rupees
}

export function rankMandis(input: RecommendInput): CandidateMandi[] {
  const { lot, crop, dispatchHour, agreedPrice } = input

  const trading = mandisTrading(crop.commodity)
  if (!trading.length) return []

  // Nearest few, plus whoever is paying the most today - so the comparison
  // always contains the market a farmer would have picked on price alone.
  const byDistance = [...trading].sort(
    (a, b) => roadDistanceKm(lot.pickup, a.mandi.place) - roadDistanceKm(lot.pickup, b.mandi.place),
  )
  const highestPrice = [...trading].sort((a, b) => b.price.pricePerKg - a.price.pricePerKg)[0]
  const shortlist = dedupe([...byDistance.slice(0, CANDIDATE_LIMIT), highestPrice])

  const vc = classFor(lot.weightKg)

  const evaluated = shortlist.map(({ mandi, price }) => {
    const route = optimiseRoute(lot.pickup, [], mandi.place, vc.fuelKmPerLitre)
    const transitHours = route.durationMin / 60

    const spoilage = assessSpoilage({
      crop,
      transitHours,
      temperatureC: averageTemperature(dispatchHour, transitHours),
      refrigerated: vc.refrigerated,
    })

    const transportCost = agreedPrice ?? hireCost(vc, route.distanceKm)
    const grossRevenue = lot.weightKg * price.pricePerKg
    const lossValue = lot.weightKg * spoilage.spoilage * price.pricePerKg

    const candidate: CandidateMandi = {
      mandi,
      price,
      grossRevenue,
      route,
      transportCost,
      transportIsEstimate: agreedPrice === undefined,
      spoilage,
      lossValue,
      netRealization: grossRevenue - transportCost - lossValue,
      rank: 0,
      recommended: false,
    }
    return candidate
  })

  evaluated.sort((a, b) => b.netRealization - a.netRealization)
  evaluated.forEach((c, i) => {
    c.rank = i + 1
    c.recommended = i === 0
  })
  return evaluated
}

function dedupe<T extends { mandi: { id: string } }>(items: T[]): T[] {
  const seen = new Set<string>()
  return items.filter((i) => {
    if (seen.has(i.mandi.id)) return false
    seen.add(i.mandi.id)
    return true
  })
}
