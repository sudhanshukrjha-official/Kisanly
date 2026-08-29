/**
 * A sanity run over the recommendation chain, outside the browser.
 * `npx tsx scripts/smoke.ts`
 */
import { YOUR_LOT, TRANSPORT_POOL, VEHICLES, PARTY_BY_ID } from '../src/data/seed'
import { cropById } from '../src/data/crops'
import { rankMandis } from '../src/engine/recommend'
import { PRICE_SOURCE, tradableCommodities } from '../src/data/prices'
import { demandAlerts, formGroupBooking, scoreListings } from '../src/engine/equipment'
import { EQUIPMENT_REQUESTS, LISTINGS } from '../src/data/seed'

console.log('price source:', PRICE_SOURCE.label)
console.log('arrival date:', PRICE_SOURCE.arrivalDate, '| records joined:', PRICE_SOURCE.recordCount)
console.log('comparable commodities:', tradableCommodities().join(', '))
console.log()

const crop = cropById(YOUR_LOT.cropId)
const start = performance.now()
const candidates = rankMandis({
  lot: YOUR_LOT,
  crop,
  request: {
    id: 'smoke',
    lotId: YOUR_LOT.id,
    farmerId: YOUR_LOT.farmerId,
    cropId: YOUR_LOT.cropId,
    weightKg: YOUR_LOT.weightKg,
    pickup: YOUR_LOT.pickup,
    windowStart: new Date('2026-08-30T06:00:00+05:30').toISOString(),
    windowEnd: new Date('2026-08-30T10:00:00+05:30').toISOString(),
    status: 'open',
  },
  pool: TRANSPORT_POOL,
  vehicles: VEHICLES,
  partiesById: PARTY_BY_ID,
  dispatchHour: 6,
})
const ms = performance.now() - start

console.log(`${crop.label} ${YOUR_LOT.weightKg} kg from ${YOUR_LOT.pickup.name} - ranked in ${ms.toFixed(1)} ms\n`)
console.log(
  'rank  mandi              ₹/kg   km    transport   spoil   loss      net'.padEnd(80),
)
for (const c of candidates) {
  console.log(
    [
      String(c.rank).padStart(3),
      c.mandi.label.padEnd(20),
      c.price.pricePerKg.toFixed(2).padStart(6),
      c.route.distanceKm.toFixed(0).padStart(5),
      Math.round(c.transportCost).toString().padStart(9),
      (c.spoilage.spoilage * 100).toFixed(1).padStart(7) + '%',
      Math.round(c.lossValue).toString().padStart(7),
      Math.round(c.netRealization).toString().padStart(9),
      c.recommended ? '  <-- recommended' : '',
    ].join(' '),
  )
}

const winner = candidates[0]
const dearest = [...candidates].sort((a, b) => b.price.pricePerKg - a.price.pricePerKg)[0]
console.log()
console.log('highest price today:', dearest.mandi.label, `₹${dearest.price.pricePerKg.toFixed(2)}/kg`)
console.log('recommended:', winner.mandi.label, `₹${winner.price.pricePerKg.toFixed(2)}/kg`)
console.log(
  'net difference:',
  Math.round(winner.netRealization - dearest.netRealization),
  winner.mandi.id === dearest.mandi.id ? '(same mandi)' : '(price alone would have been wrong)',
)
console.log('pooling partners:', winner.aggregation.partners.length, '| saving vs solo:', Math.round(winner.aggregation.saving))
console.log('vehicle:', winner.vehicle.label, winner.vehicle.registration)

console.log('\n--- equipment ---')
const alerts = demandAlerts(EQUIPMENT_REQUESTS)
console.log('demand alerts:', alerts.map((a) => `${a.requests.length}x ${a.category}`).join(', ') || 'none')
const scored = scoreListings(LISTINGS, PARTY_BY_ID, {
  category: 'rotavator',
  place: YOUR_LOT.pickup,
  date: '2026-08-31',
  hours: 3,
  needsOperator: true,
})
console.log('top rotavator:', scored[0]?.listing.brand, scored[0]?.listing.name, 'score', scored[0]?.match.score)
const names = new Map([...PARTY_BY_ID].map(([id, p]) => [id, p.name]))
const group = formGroupBooking(scored[0].listing, EQUIPMENT_REQUESTS, names, '2026-08-31')
console.log('group booking:', group ? `${group.members.length} farmers, saves ₹${Math.round(group.savingEach)} each` : 'none that day')
