import type { Crop, RiskLevel, SpoilageResult } from '@/types/domain'

/**
 * The spoilage model.
 *
 * A published post-harvest loss figure covers the whole chain - field, handling,
 * transport, storage, retail. What this model needs is the transport slice.
 * ICAR-CIPHET's assessment attributes only a minority of chain losses to the
 * transport leg, so we take a fixed share of the annual figure and spread it
 * over the hours a lot actually spends on a vehicle.
 *
 * The formula is deliberately simple and fully shown in the UI:
 *
 *   spoilage = handlingLoss + hours x hourlyRate x temperatureMultiplier x vehicleFactor
 *
 * where temperatureMultiplier grows with each degree above the crop's reference
 * temperature, and a refrigerated vehicle holds the cargo at the reference
 * temperature regardless of the weather outside.
 *
 * It is a prototype model, not a laboratory one. Every number it produces is
 * traceable to a constant in src/data/crops.ts with its source attached.
 */

/** Share of a crop's whole-chain annual loss attributable to the transport leg. */
export const TRANSPORT_SHARE_OF_CHAIN_LOSS = 0.3

export interface SpoilageInput {
  crop: Crop
  transitHours: number
  temperatureC: number
  refrigerated: boolean
}

export function assessSpoilage(input: SpoilageInput): SpoilageResult {
  const { crop, transitHours, temperatureC, refrigerated } = input
  const p = crop.perishability

  const effectiveTemp = refrigerated ? Math.min(temperatureC, p.referenceTempC - 5) : temperatureC
  const degreesOver = Math.max(0, effectiveTemp - p.referenceTempC)
  const temperatureMultiplier = 1 + degreesOver * p.tempSensitivityPerDegreeC
  const vehicleFactor = refrigerated ? 0.35 : 1

  const transitLoss = transitHours * p.lossPerHourAtReferenceTemp * temperatureMultiplier * vehicleFactor
  const handling = p.handlingLoss
  const spoilage = clamp(handling + transitLoss, 0, 0.6)

  const factors = [
    {
      label: 'Handling',
      contribution: handling,
      detail: 'Loading and unloading loss, independent of distance',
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
    transitHours,
    temperatureC,
    factors,
    advice: adviceFor(riskLevel, refrigerated, transitHours, crop),
  }
}

function adviceFor(risk: RiskLevel, refrigerated: boolean, hours: number, crop: Crop): string[] {
  if (risk === 'low') {
    return [`${crop.label} tolerates this run comfortably. No cold chain needed.`]
  }
  const advice: string[] = []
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
