import type { Crop, RiskLevel, SpoilageResult } from '@/types/domain'

/**
 * The spoilage model.
 *
 * A published post-harvest loss figure covers the whole chain - field, handling,
 * transport, storage, retail. What this model needs are two slices of it: the
 * hours a lot spends waiting for its vehicle, and the hours it spends on one.
 *
 *   spoilage = handlingLoss
 *            + holdingHours x holdingRate x temperatureMultiplier
 *            + transitHours x transitRate x temperatureMultiplier x vehicleFactor
 *
 * where temperatureMultiplier grows with each degree above the crop's reference
 * temperature, and a refrigerated vehicle holds the cargo at the reference
 * temperature regardless of the weather outside. Waiting happens on the farm,
 * so no vehicle factor applies to it - a reefer does not help a lot it has not
 * collected yet.
 *
 * It is a prototype model, not a laboratory one. Every number it produces is
 * traceable to a constant in src/data/crops.ts with its source attached.
 */

/** Share of a crop's whole-chain annual loss attributable to the transport leg. */
export const TRANSPORT_SHARE_OF_CHAIN_LOSS = 0.3

/**
 * Share attributable to the lot sitting after harvest and before dispatch.
 *
 * Attributed, not published - flagged as such wherever it surfaces, the same
 * way src/data/crops.ts marks a banded figure apart from a cited one. It exists
 * because pooling makes a lot wait for days (docs/adr/0008), and charging those
 * days at the transit rate is plainly wrong: the transit figure carries
 * vibration, compression and repeated handling that a crate in shade does not
 * experience. Applied to a three-day wait it would put tomato at 61% and the
 * model would refuse a thing farmers really do.
 */
export const HOLDING_SHARE_OF_CHAIN_LOSS = 0.2

/** The transit hours the published transport share is spread over. */
export const NOMINAL_TRANSIT_HOURS = 3

/** The holding hours the attributed holding share is spread over. */
export const NOMINAL_HOLDING_HOURS = 24

/**
 * How a waiting hour compares with a travelling hour, from the two attributions
 * above. Roughly a twelfth: waiting is much gentler than moving, but three days
 * of it is still a great many hours.
 */
export const HOLDING_RATE_FACTOR =
  HOLDING_SHARE_OF_CHAIN_LOSS /
  NOMINAL_HOLDING_HOURS /
  (TRANSPORT_SHARE_OF_CHAIN_LOSS / NOMINAL_TRANSIT_HOURS)

export interface SpoilageInput {
  crop: Crop
  /** Hours the lot waits after harvest before the vehicle departs. */
  holdingHours?: number
  transitHours: number
  temperatureC: number
  refrigerated: boolean
  /** Mean temperature over the waiting days. Defaults to the transit figure. */
  holdingTemperatureC?: number
}

export function assessSpoilage(input: SpoilageInput): SpoilageResult {
  const { crop, transitHours, temperatureC, refrigerated } = input
  const holdingHours = Math.max(0, input.holdingHours ?? 0)
  const holdingTemperatureC = input.holdingTemperatureC ?? temperatureC
  const p = crop.perishability

  const effectiveTemp = refrigerated ? Math.min(temperatureC, p.referenceTempC - 5) : temperatureC
  const degreesOver = Math.max(0, effectiveTemp - p.referenceTempC)
  const temperatureMultiplier = 1 + degreesOver * p.tempSensitivityPerDegreeC
  const vehicleFactor = refrigerated ? 0.35 : 1

  // Waiting happens on the farm. The vehicle has not arrived, so its factor
  // cannot apply, but the weather still does.
  const holdingDegreesOver = Math.max(0, holdingTemperatureC - p.referenceTempC)
  const holdingTempMultiplier = 1 + holdingDegreesOver * p.tempSensitivityPerDegreeC
  const holdingRate = p.lossPerHourAtReferenceTemp * HOLDING_RATE_FACTOR
  const holdingLoss = holdingHours * holdingRate * holdingTempMultiplier

  const transitLoss =
    transitHours * p.lossPerHourAtReferenceTemp * temperatureMultiplier * vehicleFactor
  const handling = p.handlingLoss
  const spoilage = clamp(handling + holdingLoss + transitLoss, 0, 0.6)

  const waitDetail =
    holdingHours > 0
      ? `${(holdingHours / 24).toFixed(1)} days at ${(holdingRate * 100).toFixed(3)}% per hour (attributed, not published)`
      : 'Departs the day it is harvested'

  const factors = [
    {
      label: 'Handling',
      contribution: handling,
      detail: 'Loading and unloading loss, independent of distance',
    },
    {
      label: 'Waiting for the vehicle',
      contribution: holdingLoss,
      detail: waitDetail,
    },
    {
      label: 'Time in transit',
      contribution: transitHours * p.lossPerHourAtReferenceTemp * vehicleFactor,
      detail: `${transitHours.toFixed(1)} h at ${(p.lossPerHourAtReferenceTemp * 100).toFixed(2)}% per hour`,
    },
    {
      label: 'Temperature',
      contribution: transitLoss - transitHours * p.lossPerHourAtReferenceTemp * vehicleFactor,
      detail: refrigerated
        ? `Reefer holds ${p.referenceTempC - 5}C against ${temperatureC}C outside`
        : degreesOver > 0
          ? `${degreesOver.toFixed(0)}C above the ${p.referenceTempC}C reference`
          : `At or below the ${p.referenceTempC}C reference`,
    },
  ]

  const score = Math.round(clamp(spoilage / 0.15, 0, 1) * 100)
  const riskLevel: RiskLevel = score >= 55 ? 'high' : score >= 25 ? 'medium' : 'low'

  return {
    spoilage,
    riskLevel,
    score,
    holdingHours,
    transitHours,
    temperatureC,
    factors,
    advice: adviceFor(riskLevel, refrigerated, transitHours, holdingHours, crop),
  }
}

/** What one more day of waiting costs this crop, as a fraction of the lot. */
export function holdingLossPerDay(crop: Crop, temperatureC: number): number {
  const p = crop.perishability
  const degreesOver = Math.max(0, temperatureC - p.referenceTempC)
  const multiplier = 1 + degreesOver * p.tempSensitivityPerDegreeC
  return 24 * p.lossPerHourAtReferenceTemp * HOLDING_RATE_FACTOR * multiplier
}

function adviceFor(
  risk: RiskLevel,
  refrigerated: boolean,
  hours: number,
  holdingHours: number,
  crop: Crop,
): string[] {
  if (risk === 'low') {
    return [`${crop.label} tolerates this run comfortably. No cold chain needed.`]
  }
  const advice: string[] = []
  if (holdingHours >= 24) {
    advice.push(
      `Most of this is the ${(holdingHours / 24).toFixed(0)}-day wait, not the drive. A shorter pickup window moves the lot sooner.`,
    )
  }
  if (!refrigerated) advice.push('A refrigerated vehicle would cut the temperature component sharply.')
  if (hours > 4) advice.push('Move the dispatch to early morning to shorten the hot part of the journey.')
  advice.push('A nearer mandi may net more even at a lower price per kg.')
  if (risk === 'high') advice.push('Consider cold storage rather than dispatching this lot today.')
  return advice
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n))
}

/**
 * Late-August Nashik. Real weather is one more thing that can fail on stage, so
 * the temperature curve is a documented daily profile rather than an API call.
 */
export function temperatureAt(hour: number): number {
  const profile = [23, 22, 22, 21, 21, 22, 24, 26, 28, 30, 31, 32, 33, 33, 32, 31, 30, 29, 27, 26, 25, 25, 24, 23]
  return profile[Math.max(0, Math.min(23, Math.round(hour)))]
}

/** Mean temperature a lot experiences leaving at `startHour` for `hours`. */
export function averageTemperature(startHour: number, hours: number): number {
  const steps = Math.max(1, Math.ceil(hours))
  let total = 0
  for (let i = 0; i < steps; i++) total += temperatureAt((startHour + i) % 24)
  return total / steps
}

/** The round-the-clock mean, which is what a lot waiting on the farm feels. */
export const DAILY_MEAN_TEMPERATURE_C = averageTemperature(0, 24)
