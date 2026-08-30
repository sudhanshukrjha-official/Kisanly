/**
 * Runs the product's two central claims against the real snapshot.
 *
 *   1. Is there a case where the highest published price is NOT the best mandi
 *      once the trip and the spoilage are paid for? If this ever prints "price
 *      always wins", the pitch needs rewriting, not the code.
 *
 *   2. Does the transport type actually change the answer? Pool is linear in
 *      distance and makes the lot wait; dedicated is flat and leaves today. If
 *      the two never disagree, the whole transport-type screen is decoration.
 *
 * The app itself starts empty, so this builds a lot in memory rather than
 * reading one out of the store.
 */
import { CROPS } from '@/data/crops'
import { VILLAGES } from '@/data/geography'
import { PRICE_SOURCE, tradableCommodities } from '@/data/prices'
import { rankBothTypes } from '@/engine/recommend'
import { rupees } from '@/lib/utils'

const pickup = VILLAGES.find((v) => v.name === 'Niphad') ?? VILLAGES[0]
const POOL_WINDOW_DAYS = 2

// Two lot sizes, because the answer is supposed to change between them: a lot
// too small to fill a vehicle should pool, and one that nearly fills it should
// not (docs/adr/0007). One weight would only ever show half the model.
const WEIGHTS = [250, 650]

console.log('price source:', PRICE_SOURCE.label)
console.log('arrival date:', PRICE_SOURCE.arrivalDate, '| records joined:', PRICE_SOURCE.recordCount)
console.log(`from ${pickup.name}, pooled window ${POOL_WINDOW_DAYS} days`)

const comparable = new Set(tradableCommodities())

for (const WEIGHT_KG of WEIGHTS) {
console.log(`\n── ${WEIGHT_KG} kg lot\n`)
let priceDivergences = 0
let typeDivergences = 0
let poolWins = 0
let comparisons = 0

for (const crop of CROPS.filter((c) => comparable.has(c.commodity))) {
  const { dedicated, pool } = rankBothTypes({
    lot: { weightKg: WEIGHT_KG, pickup },
    crop,
    dispatchHour: 6,
    dedicatedWaitDays: 0,
    poolWaitDays: POOL_WINDOW_DAYS,
  })
  if (dedicated.length < 2 || pool.length < 2) continue
  comparisons++

  const bestDedicated = dedicated[0]
  const bestPool = pool[0]
  const winner = bestPool.netRealization >= bestDedicated.netRealization ? bestPool : bestDedicated
  if (winner === bestPool) poolWins++

  // Claim 1: does the price leader lose on net, under the winning type?
  const ranked = winner === bestPool ? pool : dedicated
  const dearest = [...ranked].sort((a, b) => b.price.pricePerKg - a.price.pricePerKg)[0]
  const priceLoses = winner.mandi.id !== dearest.mandi.id
  if (priceLoses) priceDivergences++

  // Claim 2: do the two transport types pick different mandis?
  const differentMandi = bestPool.mandi.id !== bestDedicated.mandi.id
  if (differentMandi) typeDivergences++

  console.log(
    [
      crop.label.padEnd(14),
      `${winner.transportType === 'pool' ? 'POOL' : 'DED '}`,
      `keeps ${rupees(winner.netRealization)}`.padEnd(18),
      `at ${winner.mandi.label}`.padEnd(28),
      priceLoses
        ? `price leader ${dearest.mandi.label} loses by ${rupees(winner.netRealization - dearest.netRealization)}`
        : 'price leader also wins',
      differentMandi ? '| types disagree on the mandi' : '',
    ].join('  '),
  )
}

console.log()
console.log(
  priceDivergences
    ? `${priceDivergences} of ${comparisons} crops: the highest price is not the best mandi.`
    : 'In every scenario today the highest price also wins on net.',
)
console.log(
  typeDivergences
    ? `${typeDivergences} of ${comparisons} crops: pool and dedicated pick different mandis.`
    : 'Pool and dedicated always agree on the mandi today.',
)
console.log(
  `${poolWins} of ${comparisons} crops are better pooled at ${WEIGHT_KG} kg` +
    (poolWins === comparisons
      ? '.'
      : poolWins === 0
        ? ' — every one of them should pay for its own vehicle.'
        : `; the other ${comparisons - poolWins} should pay for their own vehicle.`),
)
}
