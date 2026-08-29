import snapshot from './mandi-prices.snapshot.json'
import { MANDI_BY_ID, MANDI_BY_MARKET } from './geography'
import type { Mandi, ModalPrice } from '@/types/domain'

/**
 * The data boundary. Agmarknet publishes rupees per quintal; every farmer-facing
 * figure in FarmApp is rupees per kilogram. The conversion happens here, once,
 * and nowhere else. See CONTEXT.md under "Modal Price" and docs/adr/0003.
 */
const QUINTAL_IN_KG = 100

interface SnapshotRecord {
  district: string
  market: string
  commodity: string
  variety: string
  grade: string
  arrivalDate: string
  minPricePerQuintal: number
  maxPricePerQuintal: number
  modalPricePerQuintal: number
}

interface Snapshot {
  source: string
  resource: string
  state: string
  fetchedAt: string
  arrivalDate: string
  note: string
  records: SnapshotRecord[]
}

const data = snapshot as Snapshot

export const PRICE_SOURCE = {
  label: data.source,
  arrivalDate: data.arrivalDate,
  fetchedAt: data.fetchedAt,
  recordCount: data.records.length,
}

/** Every published price we could join to a mandi we know the location of. */
export const PRICES: ModalPrice[] = data.records.flatMap((r) => {
  const mandi = MANDI_BY_MARKET.get(r.market)
  if (!mandi) return []
  return [
    {
      mandiId: mandi.id,
      commodity: r.commodity,
      pricePerKg: r.modalPricePerQuintal / QUINTAL_IN_KG,
      minPerKg: r.minPricePerQuintal / QUINTAL_IN_KG,
      maxPerKg: r.maxPricePerQuintal / QUINTAL_IN_KG,
      arrivalDate: r.arrivalDate,
    },
  ]
})

/**
 * A mandi can report the same commodity twice in a day (different varieties or
 * grades). We keep the highest modal price, which is what a farmer comparing
 * markets would quote.
 */
const byMandiAndCommodity = new Map<string, ModalPrice>()
for (const price of PRICES) {
  const key = `${price.mandiId}::${price.commodity}`
  const existing = byMandiAndCommodity.get(key)
  if (!existing || price.pricePerKg > existing.pricePerKg) byMandiAndCommodity.set(key, price)
}

export function priceAt(mandiId: string, commodity: string): ModalPrice | null {
  return byMandiAndCommodity.get(`${mandiId}::${commodity}`) ?? null
}

/** Every mandi that published a price for this commodity today. */
export function mandisTrading(commodity: string): { mandi: Mandi; price: ModalPrice }[] {
  const out: { mandi: Mandi; price: ModalPrice }[] = []
  for (const [key, price] of byMandiAndCommodity) {
    if (!key.endsWith(`::${commodity}`)) continue
    const mandi = MANDI_BY_ID.get(price.mandiId)
    if (mandi) out.push({ mandi, price })
  }
  return out
}

/** Commodities with a price at two or more located mandis - the comparable ones. */
export function tradableCommodities(): string[] {
  const counts = new Map<string, number>()
  for (const key of byMandiAndCommodity.keys()) {
    const commodity = key.split('::')[1]
    counts.set(commodity, (counts.get(commodity) ?? 0) + 1)
  }
  return [...counts.entries()]
    .filter(([, n]) => n >= 2)
    .sort((a, b) => b[1] - a[1])
    .map(([commodity]) => commodity)
}
