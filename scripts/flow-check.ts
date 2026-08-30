/**
 * Walks the whole marketplace once, in order, and asserts what should be true
 * at each step:
 *
 *   register → add a lot → see both prices → publish with a transport type →
 *   a transporter declares a lane → the request reaches them with the trip
 *   economics attached → they accept → a second farmer joins the same vehicle
 *   without moving the first farmer's price → the deadline arrives → the trip
 *   departs loaded or not → delivery → the farmer records what they got.
 *
 * This is the flow the product is for, and it is the one thing a render check
 * cannot prove. `npx tsx scripts/flow-check.ts`
 */
import { accountService } from '@/services/accounts'
import { farmService } from '@/services/farm'
import { transportService } from '@/services/transport'
import { advanceDays, resetWorld } from '@/services/db'
import { VILLAGES, MANDI_BY_ID } from '@/data/geography'
import {
  POOL_BREAK_EVEN_FILL,
  POOL_PICKUP_CHARGE,
  POOL_RATE_PER_KG_KM,
  POOL_TARGET_MEMBERS,
  vehicleClass,
} from '@/data/vehicles'
import { priceDedicated, pricePool } from '@/engine/pricing'
import { roadDistanceKm } from '@/engine/geo'
import { km, percent, rupees, weight } from '@/lib/utils'

let failures = 0

function check(label: string, condition: boolean, detail = '') {
  if (condition) {
    console.log(`ok    ${label}${detail ? ` — ${detail}` : ''}`)
  } else {
    failures++
    console.log(`FAIL  ${label}${detail ? ` — ${detail}` : ''}`)
  }
}

function section(title: string) {
  console.log(`\n── ${title}`)
}

const niphad = VILLAGES.find((v) => v.name === 'Niphad')!
// Kasbe Sukene is close to Niphad, so it falls inside a sensible collection
// radius. Igatpuri is deliberately far: the radius has to refuse it.
const sukene = VILLAGES.find((v) => v.name === 'Kasbe Sukene')!
const faraway = VILLAGES.find((v) => v.name === 'Igatpuri')!
const PIMPALGAON = 'pimpalgaon'

resetWorld()

// -------------------------------------------------------------- registration

section('Registration')

const ramesh = await accountService.register({
  name: 'Ramesh Pawar',
  phone: '+91 98220 41125',
  role: 'farmer',
  villageName: niphad.name,
  place: niphad,
})
const sunita = await accountService.register({
  name: 'Sunita Aher',
  phone: '+91 98220 41126',
  role: 'farmer',
  villageName: sukene.name,
  place: sukene,
})
const distant = await accountService.register({
  name: 'Kailas Bhoir',
  phone: '+91 98220 41127',
  role: 'farmer',
  villageName: faraway.name,
  place: faraway,
})
const vikram = await accountService.register({
  name: 'Vikram Shinde',
  phone: '+91 98220 41128',
  role: 'transporter',
  villageName: niphad.name,
  place: niphad,
  vehicle: { kind: 'mini-truck', registration: 'MH15 AB 1234' },
})

const vehicles = await accountService.vehiclesOf(vikram.id)
check('a transporter registers with a vehicle', vehicles.length === 1, vehicles[0]?.registration)
check('nobody is verified at signup', !vikram.verified && vikram.completedTrips === 0)

// ------------------------------------------------------------------- pricing

section('Both prices, before anybody is asked')

const smallLot = await farmService.createLot({
  farmerId: ramesh.id,
  cropId: 'tomato',
  weightKg: 300,
  harvestOn: new Date().toISOString(),
  pickup: niphad,
})

const options = await transportService.priceOptions(smallLot.id, PIMPALGAON)
check(
  'a small lot is cheaper pooled',
  options.pool < options.dedicated,
  `${rupees(options.pool)} pooled vs ${rupees(options.dedicated)} dedicated over ${km(options.distanceKm)}`,
)
check(
  'the crossover weight is reported, not hidden',
  options.crossoverKg > smallLot.weightKg,
  `pool stops being cheaper above ${weight(options.crossoverKg)}`,
)
check(
  'the pool price is a pickup charge plus weight x distance x the published rate',
  Math.abs(
    options.pool - (POOL_PICKUP_CHARGE + POOL_RATE_PER_KG_KM * smallLot.weightKg * options.distanceKm),
  ) < 0.01,
  `${rupees(POOL_PICKUP_CHARGE)} pickup + ${rupees(options.pool - POOL_PICKUP_CHARGE)} carriage`,
)

/**
 * The reason the tariff has two parts.
 *
 * A single rupees-per-kg-per-km rate cannot recover a fixed turnout charge, so
 * break-even fill used to swing with a distance the transporter did not choose:
 * 75% of the vehicle on a 15 km run against 49% on an 80 km one. Splitting the
 * tariff makes it the same everywhere, which is the difference between a risk a
 * transporter can price and one they can only be unlucky with.
 */
const mini = vehicleClass('mini-truck')
const breakEvenFills = [15, 20, 30, 40, 60, 80].map((d) => {
  const routeKm = d * 1.4
  const cost = mini.fixedCharge + mini.ratePerKm * routeKm
  const payingWeight =
    (cost - POOL_TARGET_MEMBERS * POOL_PICKUP_CHARGE) / (POOL_RATE_PER_KG_KM * d)
  return payingWeight / mini.capacityKg
})
const spread = Math.max(...breakEvenFills) - Math.min(...breakEvenFills)
check(
  'break-even fill is the same at every distance',
  spread < 0.01,
  `${breakEvenFills.map((f) => `${(f * 100).toFixed(0)}%`).join(' / ')} from 15 to 80 km`,
)
check(
  'and it is the fill the tariff was designed around',
  Math.abs(breakEvenFills[0] - POOL_BREAK_EVEN_FILL) < 0.01,
  `${percent(POOL_BREAK_EVEN_FILL, 0)} of the vehicle`,
)

// Pool is not a discount: above the crossover it costs more, and the app says so.
const bigLot = await farmService.createLot({
  farmerId: ramesh.id,
  cropId: 'tomato',
  weightKg: 850,
  harvestOn: new Date().toISOString(),
  pickup: niphad,
})
const bigOptions = await transportService.priceOptions(bigLot.id, PIMPALGAON)
check(
  'a lot near vehicle capacity is cheaper dedicated',
  bigOptions.dedicated < bigOptions.pool,
  `${rupees(bigOptions.dedicated)} dedicated vs ${rupees(bigOptions.pool)} pooled at ${weight(850)}`,
)
check('the cheaper option is named', bigOptions.cheaperOnPrice === 'dedicated')

// ------------------------------------------------------- the wait is priced

section('The wait is part of the loss')

const comparison = await transportService.compareMandis(smallLot.id, { windowDays: 3 })
const poolBest = comparison.pool[0]
const dedicatedBest = comparison.dedicated[0]

check(
  'pooling a small lot still wins after three days of spoilage',
  poolBest.netRealization > dedicatedBest.netRealization,
  `${rupees(poolBest.netRealization)} vs ${rupees(dedicatedBest.netRealization)}`,
)
check(
  'the pooled candidate carries the wait',
  poolBest.waitDays === 3 && poolBest.spoilage.holdingHours === 72,
  `${percent(poolBest.spoilage.spoilage)} spoilage including the wait`,
)
check(
  'a dedicated run waits for nothing',
  dedicatedBest.spoilage.holdingHours === 0,
  `${percent(dedicatedBest.spoilage.spoilage)} spoilage`,
)

// The finding that reshaped docs/adr/0008: near the crossover the saving
// collapses, and the wait then decides against pooling.
const bigComparison = await transportService.compareMandis(bigLot.id, { windowDays: 3 })
check(
  'near the crossover the wait flips the answer to dedicated',
  bigComparison.dedicated[0].netRealization > bigComparison.pool[0].netRealization,
  `${rupees(bigComparison.dedicated[0].netRealization)} dedicated vs ${rupees(bigComparison.pool[0].netRealization)} pooled`,
)

// --------------------------------------------------------------- publishing

section('Publishing')

const rameshRequest = await transportService.publishRequest({
  lotId: smallLot.id,
  destinationMandiId: PIMPALGAON,
  transportType: 'pool',
  windowDays: 3,
})
check(
  'the price is fixed on the request itself',
  rameshRequest.price === options.pool,
  rupees(rameshRequest.price),
)
check('the lot is now seeking transport', (await farmService.lot(smallLot.id))?.status === 'seeking-transport')

const beforeLane = await transportService.matchesFor(vikram.id)
check('no lane means no requests reach the transporter', beforeLane.length === 0)

// ------------------------------------------------------------------- lanes

section('Lanes')

const lane = await transportService.createLane({
  transporterId: vikram.id,
  vehicleId: vehicles[0].id,
  base: niphad,
  destinationMandiId: PIMPALGAON,
  collectionRadiusKm: 20,
})
check(
  'a lane is a base, a destination, a vehicle and a radius',
  lane.base.name === niphad.name && lane.destinationMandiId === PIMPALGAON && lane.collectionRadiusKm === 20,
)

const matches = await transportService.matchesFor(vikram.id)
check('the request now reaches the transporter', matches.length === 1, matches[0]?.request.farmerName)
check(
  'it arrives with the trip economics attached',
  matches[0].after.revenue === rameshRequest.price && matches[0].after.cost > 0,
  `earns ${rupees(matches[0].after.revenue)}, costs ${rupees(matches[0].after.cost)} to run`,
)
check(
  'and with how far off the base it is',
  Math.abs(matches[0].distanceFromBaseKm - roadDistanceKm(niphad, niphad)) < 0.01,
)

// A farmer outside the radius is refused, not offered a bad deal.
const farLot = await farmService.createLot({
  farmerId: distant.id,
  cropId: 'tomato',
  weightKg: 250,
  harvestOn: new Date().toISOString(),
  pickup: faraway,
})
const farRequest = await transportService.publishRequest({
  lotId: farLot.id,
  destinationMandiId: PIMPALGAON,
  transportType: 'pool',
  windowDays: 3,
})
const withFaraway = await transportService.matchesFor(vikram.id)
check(
  'a pickup outside the collection radius does not reach the transporter',
  !withFaraway.some((m) => m.request.farmerId === distant.id),
  `${km(roadDistanceKm(niphad, faraway))} away, radius is ${lane.collectionRadiusKm} km`,
)

// ------------------------------------------------------------------ accepting

section('Accepting')

const trip = await transportService.acceptRequest(lane.id, rameshRequest.id)
check('accepting creates a loading trip', trip.status === 'loading' && trip.members.length === 1)
check('capacity is reserved on acceptance', trip.capacityKg - trip.members[0].weightKg === 1700)
check('the lot is booked', (await farmService.lot(smallLot.id))?.status === 'booked')
check(
  'the departure deadline is the farmer’s window end',
  trip.departBy === rameshRequest.windowEnd,
)

const takenAgain = await transportService
  .acceptRequest(lane.id, rameshRequest.id)
  .then(() => null)
  .catch((e: Error) => e)
check('a request cannot be accepted twice', takenAgain instanceof Error, (takenAgain as Error)?.message)

// -------------------------------------------------- a second farmer joins

section('A second farmer joins the same vehicle')

const sunitaLot = await farmService.createLot({
  farmerId: sunita.id,
  cropId: 'onion',
  weightKg: 400,
  harvestOn: new Date().toISOString(),
  pickup: sukene,
})
// A tighter window than Ramesh's, so accepting it must pull the departure in.
const sunitaRequest = await transportService.publishRequest({
  lotId: sunitaLot.id,
  destinationMandiId: PIMPALGAON,
  transportType: 'pool',
  windowDays: 1,
})

const secondMatches = await transportService.matchesFor(vikram.id)
const sunitaMatch = secondMatches.find((m) => m.request.id === sunitaRequest.id)!
check(
  'the transporter is warned that accepting pulls the departure forward',
  sunitaMatch.tightensDepartureTo === sunitaRequest.windowEnd,
  `from ${new Date(trip.departBy).toDateString()} to ${new Date(sunitaRequest.windowEnd).toDateString()}`,
)
check(
  'and shown what the marginal load does to the margin',
  sunitaMatch.before !== null && sunitaMatch.after.revenue > sunitaMatch.before.revenue,
  `${rupees(sunitaMatch.before!.margin)} → ${rupees(sunitaMatch.after.margin)}`,
)

const rameshPriceBefore = trip.members[0].price
const shared = await transportService.acceptRequest(lane.id, sunitaRequest.id)

check('both lots are on one vehicle', shared.members.length === 2)
check(
  'the first farmer’s price did not move when the second joined',
  shared.members.find((m) => m.farmerId === ramesh.id)!.price === rameshPriceBefore,
  rupees(rameshPriceBefore),
)
check(
  'each farmer pays their own weight over their own distance',
  Math.abs(
    shared.members.find((m) => m.farmerId === sunita.id)!.price -
      pricePool(400, roadDistanceKm(sukene, MANDI_BY_ID.get(PIMPALGAON)!.place)).price,
  ) < 0.01,
)
check(
  'the deadline tightened to the earliest window',
  shared.departBy === sunitaRequest.windowEnd,
)

const economics = (await transportService.economicsOf(shared.id))!
check(
  'the transporter’s margin is what the members pay less what the route costs',
  Math.abs(economics.margin - (economics.revenue - economics.cost)) < 0.01,
  `${rupees(economics.revenue)} − ${rupees(economics.cost)} = ${rupees(economics.margin)}`,
)
check(
  'the route now collects both pickups',
  shared.route.stops.length === 3,
  shared.route.stops.map((s) => s.name).join(' → '),
)

// ------------------------------------------------------------- dedicated

section('A dedicated hire takes the whole vehicle')

const dedicatedLot = await farmService.createLot({
  farmerId: ramesh.id,
  cropId: 'tomato',
  weightKg: 500,
  harvestOn: new Date().toISOString(),
  pickup: niphad,
})
const dedicatedRequest = await transportService.publishRequest({
  lotId: dedicatedLot.id,
  destinationMandiId: PIMPALGAON,
  transportType: 'dedicated',
  windowDays: 0,
})
check(
  'a dedicated request is priced at the whole-vehicle hire rate',
  Math.abs(
    dedicatedRequest.price -
      priceDedicated(500, roadDistanceKm(niphad, MANDI_BY_ID.get(PIMPALGAON)!.place)).price,
  ) < 0.01,
  rupees(dedicatedRequest.price),
)
const dedicatedRefused = await transportService
  .acceptRequest(lane.id, dedicatedRequest.id)
  .then(() => null)
  .catch((e: Error) => e)
check(
  'it cannot board a vehicle already loading a pool',
  dedicatedRefused instanceof Error,
  (dedicatedRefused as Error)?.message,
)

// -------------------------------------------------- filling the vehicle

section('Filling the vehicle')

const marginBefore = (await transportService.economicsOf(shared.id))!.margin
check(
  'a half-empty trip does not clear its costs',
  marginBefore < 0,
  `${rupees(marginBefore)} at ${percent(700 / 2000, 0)} full — which is why the transporter waits`,
)

// A lot at a pickup the vehicle already visits adds revenue and no route at
// all. A lot off the line adds distance, which is the transporter's to absorb.
const topUpLot = await farmService.createLot({
  farmerId: ramesh.id,
  cropId: 'onion',
  weightKg: 1200,
  harvestOn: new Date().toISOString(),
  pickup: niphad,
})
const topUpRequest = await transportService.publishRequest({
  lotId: topUpLot.id,
  destinationMandiId: PIMPALGAON,
  transportType: 'pool',
  windowDays: 3,
})
const filled = await transportService.acceptRequest(lane.id, topUpRequest.id)
const economicsFull = (await transportService.economicsOf(filled.id))!

check(
  'a lot on a pickup already visited adds no distance',
  Math.abs(filled.route.distanceKm - shared.route.distanceKm) < 0.01,
  km(filled.route.distanceKm),
)
check(
  'and the trip clears its costs once the vehicle is nearly full',
  economicsFull.margin > 0,
  `${rupees(economicsFull.margin)} at ${percent(economicsFull.fillFraction, 0)} full`,
)
check(
  'break-even fill is reported to the transporter',
  economicsFull.breakEvenKg > 0 && economicsFull.breakEvenKg < economicsFull.capacityKg,
  `clears its costs above ${weight(economicsFull.breakEvenKg)}`,
)

// ----------------------------------------------------------- withdrawing

section('Withdrawing')

await transportService.cancelRequest(farRequest.id)
check(
  'an open request nobody took can be withdrawn freely',
  (await farmService.lot(farLot.id))?.status === 'planned',
)

const cancelEarly = await transportService
  .cancelRequest(topUpRequest.id)
  .then(() => true)
  .catch(() => false)
check(
  'so can an accepted one, while the vehicle is still far from leaving',
  cancelEarly,
  'more than 12 hours before departure',
)

// Move to within the free-cancellation window of the deadline.
advanceDays(0.6)

const cancelTooLate = await transportService
  .cancelRequest(sunitaRequest.id)
  .then(() => null)
  .catch((e: Error) => e)
check(
  'but not once the vehicle leaves within 12 hours',
  cancelTooLate instanceof Error,
  (cancelTooLate as Error)?.message,
)

// ----------------------------------------------------------- the deadline

section('The deadline arrives')

advanceDays(0.6)

const afterDeadline = (await transportService.trip(shared.id))!
check(
  'the trip departs at its deadline, loaded or not',
  afterDeadline.status === 'departed',
  `${percent(
    afterDeadline.members.reduce((s, m) => s + m.weightKg, 0) / afterDeadline.capacityKg,
    0,
  )} full — the shortfall is the transporter's`,
)
check('both lots are in transit', (await farmService.lot(smallLot.id))?.status === 'in-transit')

await transportService.advance(shared.id)
await transportService.advance(shared.id)

const delivered = (await transportService.trip(shared.id))!
check('the trip is delivered', delivered.status === 'delivered')
check('the lots are delivered', (await farmService.lot(sunitaLot.id))?.status === 'delivered')

const vikramAfter = (await accountService.get(vikram.id))!
check(
  'the transporter’s completed trips went up',
  vikramAfter.completedTrips === 1,
  'verification is earned from these, never granted',
)

// -------------------------------------------------------------- actuals

section('What actually happened')

await transportService.recordActuals(delivered.id, smallLot.id, { pricePerKg: 11.5, weightKg: 288 })
const withActuals = (await transportService.trip(delivered.id))!
const rameshMember = withActuals.members.find((m) => m.farmerId === ramesh.id)!
check(
  'the farmer can record what they actually got',
  rameshMember.actualPricePerKg === 11.5 && rameshMember.actualWeightKg === 288,
  `${rupees(11.5, { decimals: true })}/kg on ${weight(288)} of ${weight(300)} sent`,
)

const observed = await transportService.observedPoolRate()
check(
  'realised rates are reported separately from the published rate',
  observed !== null && observed.samples === 2,
  observed
    ? `${observed.samples} samples, ${percent(Math.abs(observed.driftFromPublished), 1)} from published`
    : 'none',
)

// ----------------------------------------------------------------- summary

console.log()
if (failures) {
  console.log(`${failures} check${failures > 1 ? 's' : ''} failed`)
  process.exit(1)
} else {
  console.log('All checks passed')
}
