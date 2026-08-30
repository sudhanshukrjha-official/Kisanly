import type { CandidateMandi, Crop, HarvestLot, TransportType } from '@/types/domain'
import { optimiseRoute, roadDistanceKm } from './geo'
import { assessSpoilage, averageTemperature, DAILY_MEAN_TEMPERATURE_C } from './spoilage'
import { priceFor } from './pricing'
import { mandisTrading } from '@/data/prices'
import { classFor } from '@/data/vehicles'

/**
 * Net Realization, and the loop it sits inside.
 *
 *   Net Realization = Gross Revenue - Transport Cost - Loss Value
 *
 * Transport cost depends on the route; the route depends on which mandi is the
 * destination; Loss Value depends on time, which depends on the route and on
 * how long the lot waits for its vehicle. No term can be computed first.
 *
 * docs/adr/0001 records how we break it: we do not. Every candidate mandi is
 * evaluated end to end - its own route, its own wait, its own spoilage - and
 * the completed results are ranked.
 *
 * Every candidate is evaluated under one Transport Type, because the ranking
 * genuinely changes between them (docs/adr/0008). The Pool Rate is linear in
 * distance while a Hire Rate is mostly fixed, so pooling pulls the
 * recommendation toward nearer mandis, and pooling makes the lot wait, which
 * costs a perishable crop more than the transport saves once the lot is near
 * the weight that would fill a vehicle anyway.
 */

/** How many mandis get the full treatment. Cost is linear in this. */
export const CANDIDATE_LIMIT = 6

export interface RecommendInput {
  lot: Pick<HarvestLot, 'weightKg' | 'pickup'>
  crop: Crop
  /** Hour of day the lot would be dispatched, 0-23. */
  dispatchHour: number
  transportType: TransportType
  /**
   * Days between harvest and departure. For pool this is the pickup window,
   * because the transporter may use all of it (docs/adr/0007) - the figure
   * shown is therefore the commitment, not the optimistic case.
   */
  waitDays: number
  /** Mandi ids some transporter runs a Lane to. Unserved ones still rank. */
  servedMandiIds?: ReadonlySet<string>
}

export function rankMandis(input: RecommendInput): CandidateMandi[] {
  const { lot, crop, dispatchHour, transportType, waitDays } = input
  const served = input.servedMandiIds ?? new Set<string>()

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
  const holdingHours = Math.max(0, waitDays) * 24

  const evaluated = shortlist.map(({ mandi, price }) => {
    const route = optimiseRoute(lot.pickup, [], mandi.place, vc.fuelKmPerLitre)
    const transitHours = route.durationMin / 60

    const spoilage = assessSpoilage({
      crop,
      holdingHours,
      transitHours,
      temperatureC: averageTemperature(dispatchHour, transitHours),
      holdingTemperatureC: DAILY_MEAN_TEMPERATURE_C,
      refrigerated: vc.refrigerated,
    })

    const transportCost = priceFor(transportType, lot.weightKg, route.distanceKm)
    const grossRevenue = lot.weightKg * price.pricePerKg
    const lossValue = lot.weightKg * spoilage.spoilage * price.pricePerKg

    const candidate: CandidateMandi = {
      mandi,
      price,
      transportType,
      grossRevenue,
      route,
      transportCost,
      waitDays,
      spoilage,
      lossValue,
      netRealization: grossRevenue - transportCost - lossValue,
      served: served.has(mandi.id),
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

/**
 * Both rankings at once, which is what the comparison screen actually needs:
 * the farmer is choosing a transport type and a mandi in the same breath, and
 * the best mandi is not always the same one under each.
 */
export interface TypedRanking {
  dedicated: CandidateMandi[]
  pool: CandidateMandi[]
}

export function rankBothTypes(
  input: Omit<RecommendInput, 'transportType' | 'waitDays'> & {
    dedicatedWaitDays: number
    poolWaitDays: number
  },
): TypedRanking {
  return {
    dedicated: rankMandis({
      ...input,
      transportType: 'dedicated',
      waitDays: input.dedicatedWaitDays,
    }),
    pool: rankMandis({ ...input, transportType: 'pool', waitDays: input.poolWaitDays }),
  }
}

function dedupe<T extends { mandi: { id: string } }>(items: T[]): T[] {
  const seen = new Set<string>()
  return items.filter((i) => {
    if (seen.has(i.mandi.id)) return false
    seen.add(i.mandi.id)
    return true
  })
}
