/**
 * Runs the product's central claim against the real snapshot: is there a case
 * where the highest published price is NOT the best mandi once the trip and the
 * spoilage are paid for? If this ever prints "price always wins", the pitch
 * needs rewriting, not the code.
 *
 * The app itself starts empty, so this builds a lot in memory rather than
 * reading one out of the store.
 */
import { CROPS } from '@/data/crops'
import { VILLAGES } from '@/data/geography'
import { PRICE_SOURCE, tradableCommodities } from '@/data/prices'
import { rankMandis } from '@/engine/recommend'

const pickup = VILLAGES.find((v) => v.name === 'Niphad') ?? VILLAGES[0]
const WEIGHT_KG = 650

console.log('price source:', PRICE_SOURCE.label)
console.log('arrival date:', PRICE_SOURCE.arrivalDate, '| records joined:', PRICE_SOURCE.recordCount)
console.log(`lot: ${WEIGHT_KG} kg from ${pickup.name}\n`)

const comparable = new Set(tradableCommodities())
let divergences = 0
let comparisons = 0

for (const crop of CROPS.filter((c) => comparable.has(c.commodity))) {
  for (const hour of [6, 14]) {
    const ranked = rankMandis({
      lot: { weightKg: WEIGHT_KG, pickup },
      crop,
      dispatchHour: hour,
    })
    if (ranked.length < 2) continue
    comparisons++

    const best = ranked[0]
    const dearest = [...ranked].sort((a, b) => b.price.pricePerKg - a.price.pricePerKg)[0]
    const diverges = best.mandi.id !== dearest.mandi.id
    if (diverges) divergences++

    console.log(
      [
        crop.label.padEnd(14),
        `${String(hour).padStart(2)}:00`,
        `${ranked.length} mandis`.padStart(9),
        `best ${best.mandi.label} ₹${best.price.pricePerKg.toFixed(2)}`.padEnd(34),
        diverges
          ? `PRICE LEADER ${dearest.mandi.label} ₹${dearest.price.pricePerKg.toFixed(2)} loses by ₹${Math.round(best.netRealization - dearest.netRealization)}`
          : 'price leader also wins',
        `spoil ${(best.spoilage.spoilage * 100).toFixed(1)}%`,
      ].join('  '),
    )
  }
}

console.log()
console.log(
  divergences
    ? `${divergences} of ${comparisons} scenarios: the highest price is not the best mandi.`
    : 'In every scenario today the highest price also wins on net.',
)
