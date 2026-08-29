import type { Crop } from '@/types/domain'

/**
 * Perishability constants.
 *
 * Two of these figures are published and two are banded, and the difference is
 * marked, because the alternative is inventing decimals and calling them data.
 *
 * PUBLISHED - NABCONS "Study to Determine Post-Harvest Losses of Agri Produce
 * in India" (2022, reference years 2020-22, 54 commodities), commissioned by
 * the Ministry of Food Processing Industries: tomato 11.6%, wheat 4.17%
 * (down from 5.96% in 2012), guava 15%, apple and sapota 9.5%.
 *
 * BANDED - the Ministry told Parliament (6 August 2024) that post-harvest
 * losses run 4-8% for grains and 5-15% for fruits and vegetables. Crops
 * without a published figure are placed inside that band by storability, and
 * flagged so nobody mistakes an estimate for a citation.
 *
 * ICAR-CIPHET's earlier 2015 assessment put vegetable losses between 4.58%
 * (tapioca) and 12.44% (tomato), which brackets the same range.
 *
 * The annual figure is a whole-chain number. What the transit model needs is a
 * per-hour rate, so we attribute a share of the annual loss to the transport
 * leg and express it hourly - documented in src/engine/spoilage.ts.
 */

const NABCONS = 'NABCONS 2022, Ministry of Food Processing Industries'
const BAND = 'Placed in the 5-15% fruit-and-vegetable band reported to Parliament, 6 Aug 2024'
const GRAIN_BAND = 'Placed in the 4-8% grain band reported to Parliament, 6 Aug 2024'

export const CROPS: Crop[] = [
  {
    id: 'onion',
    commodity: 'Onion',
    label: 'Onion',
    perishability: {
      lossPerHourAtReferenceTemp: 0.0022,
      referenceTempC: 25,
      tempSensitivityPerDegreeC: 0.06,
      handlingLoss: 0.008,
      publishedAnnualLossPct: 6.5,
      source: `${BAND} - low end, a cured bulb crop with high storability`,
    },
  },
  {
    id: 'tomato',
    commodity: 'Tomato',
    label: 'Tomato',
    perishability: {
      lossPerHourAtReferenceTemp: 0.0085,
      referenceTempC: 25,
      tempSensitivityPerDegreeC: 0.11,
      handlingLoss: 0.02,
      publishedAnnualLossPct: 11.6,
      source: `${NABCONS} - published figure`,
    },
  },
  {
    id: 'potato',
    commodity: 'Potato',
    label: 'Potato',
    perishability: {
      lossPerHourAtReferenceTemp: 0.0018,
      referenceTempC: 25,
      tempSensitivityPerDegreeC: 0.05,
      handlingLoss: 0.008,
      publishedAnnualLossPct: 7.0,
      source: `${BAND} - low end, a tuber with high storability`,
    },
  },
  {
    id: 'green-chilli',
    commodity: 'Green Chilli',
    label: 'Green Chilli',
    perishability: {
      lossPerHourAtReferenceTemp: 0.0062,
      referenceTempC: 25,
      tempSensitivityPerDegreeC: 0.09,
      handlingLoss: 0.015,
      publishedAnnualLossPct: 10.0,
      source: BAND,
    },
  },
  {
    id: 'cabbage',
    commodity: 'Cabbage',
    label: 'Cabbage',
    perishability: {
      lossPerHourAtReferenceTemp: 0.0045,
      referenceTempC: 25,
      tempSensitivityPerDegreeC: 0.07,
      handlingLoss: 0.012,
      publishedAnnualLossPct: 8.5,
      source: BAND,
    },
  },
  {
    id: 'cauliflower',
    commodity: 'Cauliflower',
    label: 'Cauliflower',
    perishability: {
      lossPerHourAtReferenceTemp: 0.0058,
      referenceTempC: 25,
      tempSensitivityPerDegreeC: 0.085,
      handlingLoss: 0.015,
      publishedAnnualLossPct: 9.5,
      source: BAND,
    },
  },
  {
    id: 'brinjal',
    commodity: 'Brinjal',
    label: 'Brinjal',
    perishability: {
      lossPerHourAtReferenceTemp: 0.0055,
      referenceTempC: 25,
      tempSensitivityPerDegreeC: 0.08,
      handlingLoss: 0.014,
      publishedAnnualLossPct: 9.0,
      source: BAND,
    },
  },
  {
    id: 'pomegranate',
    commodity: 'Pomegranate',
    label: 'Pomegranate',
    perishability: {
      lossPerHourAtReferenceTemp: 0.0025,
      referenceTempC: 25,
      tempSensitivityPerDegreeC: 0.05,
      handlingLoss: 0.01,
      publishedAnnualLossPct: 7.5,
      source: BAND,
    },
  },
  {
    id: 'wheat',
    commodity: 'Wheat',
    label: 'Wheat',
    perishability: {
      lossPerHourAtReferenceTemp: 0.0004,
      referenceTempC: 25,
      tempSensitivityPerDegreeC: 0.01,
      handlingLoss: 0.004,
      publishedAnnualLossPct: 4.17,
      source: `${NABCONS} - published figure, down from 5.96% in 2012`,
    },
  },
  {
    id: 'maize',
    commodity: 'Maize',
    label: 'Maize',
    perishability: {
      lossPerHourAtReferenceTemp: 0.0004,
      referenceTempC: 25,
      tempSensitivityPerDegreeC: 0.01,
      handlingLoss: 0.004,
      publishedAnnualLossPct: 5.0,
      source: GRAIN_BAND,
    },
  },
]

export const CROP_BY_ID = new Map(CROPS.map((c) => [c.id, c]))
export const CROP_BY_COMMODITY = new Map(CROPS.map((c) => [c.commodity, c]))

export function cropById(id: string): Crop {
  const crop = CROP_BY_ID.get(id)
  if (!crop) throw new Error(`Unknown crop ${id}`)
  return crop
}

/** True when the annual loss figure comes from a published study, not a band. */
export function isPublishedFigure(crop: Crop): boolean {
  return crop.perishability.source.includes('published figure')
}
