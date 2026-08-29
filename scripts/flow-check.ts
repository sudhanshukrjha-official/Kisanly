/**
 * Walks the whole marketplace once, in order, and asserts what should be true
 * at each step:
 *
 *   register → add a lot → publish it → a transporter quotes → the farmer
 *   accepts → the trip appears with spare capacity → a second farmer nearby
 *   sees it → asks to join → transporter and lead farmer both approve → the
 *   bill is re-split and everyone's share falls → delivery.
 *
 * This is the flow the product is for, and it is the one thing a render check
 * cannot prove. `npx tsx scripts/flow-check.ts`
 */
import { accountService } from '@/services/accounts'
import { farmService } from '@/services/farm'
import { transportService } from '@/services/transport'
import { resetWorld } from '@/services/db'
import { VILLAGES, MANDI_BY_ID } from '@/data/geography'
import { rupees, weight } from '@/lib/utils'

let failures = 0

function check(label: string, condition: boolean, detail = '') {
  if (condition) {
    console.log(`ok    ${label}${detail ? ` — ${detail}` : ''}`)
  } else {
    failures++
    console.log(`FAIL  ${label}${detail ? ` — ${detail}` : ''}`)
  }
}

const niphad = VILLAGES.find((v) => v.name === 'Niphad')!
// Kasbe Sukene sits close to the Niphad to Pimpalgaon line, so the detour is
// small enough for sharing to actually pay. A village far off the route is
// correctly refused by the engine, which is checked further down.
const sukene = VILLAGES.find((v) => v.name === 'Kasbe Sukene')!
const faraway = VILLAGES.find((v) => v.name === 'Igatpuri')!

resetWorld()

// -------------------------------------------------------------- registration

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
const raj = await accountService.register({
  name: 'Raj Kumar',
  phone: '+91 98220 41127',
  role: 'transporter',
  villageName: niphad.name,
  place: niphad,
  vehicle: { kind: 'mini-truck', registration: 'MH 15 AB 1234' },
})

check('three accounts registered', (await accountService.all()).length === 3)
const vehicles = await accountService.vehiclesOf(raj.id)
check('transporter has a vehicle', vehicles.length === 1, `${vehicles[0]?.label} ${weight(vehicles[0]?.capacityKg ?? 0)}`)

try {
  await accountService.register({
    name: 'Duplicate',
    phone: '+91 98220 41125',
    role: 'farmer',
    villageName: niphad.name,
    place: niphad,
  })
  check('duplicate phone rejected', false)
} catch {
  check('duplicate phone rejected', true)
}

// ------------------------------------------------------------------ the lot

const lot = await farmService.createLot({
  farmerId: ramesh.id,
  cropId: 'onion',
  weightKg: 600,
  harvestOn: new Date().toISOString().slice(0, 10),
  pickup: niphad,
})
check('lot created', lot.weightKg === 600, `${weight(lot.weightKg)} onion at ${lot.pickup.name}`)

const ranked = await transportService.rankMandisFor(lot)
check('mandis ranked before any quote', ranked.length > 1, `${ranked.length} candidates, best ${ranked[0]?.mandi.label}`)
check('transport shown as an estimate', ranked[0].transportIsEstimate)

// -------------------------------------------------------------- the request

const request = await transportService.publishRequest({
  lot,
  destinationMandiId: 'pimpalgaon',
  windowStart: new Date().toISOString(),
  windowEnd: new Date(Date.now() + 4 * 3600_000).toISOString(),
})
check('request published', (await transportService.openRequests()).length === 1)
check('lot now seeking transport', (await farmService.lot(lot.id))!.status === 'seeking-transport')

// ------------------------------------------------------------------- quote

const reference = transportService.referencePrice(request)
const quote = await transportService.quote({
  requestId: request.id,
  transporterId: raj.id,
  vehicleId: vehicles[0].id,
  price: reference + 100,
  note: 'Can collect from 5:30am',
})
check('quote sent', quote.status === 'pending', `${rupees(quote.price)} against a ${rupees(reference)} reference`)

try {
  await transportService.quote({
    requestId: request.id,
    transporterId: raj.id,
    vehicleId: vehicles[0].id,
    price: 900,
    note: '',
  })
  check('duplicate quote rejected', false)
} catch {
  check('duplicate quote rejected', true)
}

// ------------------------------------------------------------------- trip

const trip = await transportService.acceptQuote(quote.id)
check('trip created on acceptance', trip.members.length === 1)
check('lead farmer pays the agreed price', trip.members[0].cost === quote.price, rupees(trip.members[0].cost))
check('request closed', (await transportService.openRequests()).length === 0)
check('base distance recorded', trip.baseDistanceKm > 0, `${trip.baseDistanceKm.toFixed(1)} km`)

// --------------------------------------------------- the second farmer sees it

const sunitaLot = await farmService.createLot({
  farmerId: sunita.id,
  cropId: 'onion',
  weightKg: 300,
  harvestOn: new Date().toISOString().slice(0, 10),
  pickup: sukene,
})

const nearby = await transportService.tripsNear(sunitaLot.pickup, sunitaLot.weightKg, sunita.id)
check('nearby farmer sees the truck', nearby.length === 1, nearby[0] && `passes ${nearby[0].nearestApproachKm.toFixed(1)} km away, ${weight(nearby[0].remainingKg)} free`)
check(
  'joining is cheaper than going alone',
  nearby[0] && nearby[0].estimatedShare < nearby[0].soloCost,
  nearby[0] && `${rupees(nearby[0].estimatedShare)} vs ${rupees(nearby[0].soloCost)} alone`,
)

const ownLot = await transportService.tripsNear(lot.pickup, lot.weightKg, ramesh.id)
check('lead farmer is not offered their own trip', ownLot.length === 0)

// -------------------------------------------------------------- joining it

const join = await transportService.requestJoin({
  tripId: trip.id,
  lot: sunitaLot,
  message: 'At the roadside by 6am',
})
check('join request sent', join.status === 'pending', `${sunita.name}, ${join.detourKm.toFixed(1)} km detour`)

const awaitingTransporter = await transportService.joinRequestsAwaiting(raj.id)
const awaitingLead = await transportService.joinRequestsAwaiting(ramesh.id)
check('transporter is asked', awaitingTransporter.length === 1)
check('lead farmer is asked', awaitingLead.length === 1)

await transportService.approveJoin(join.id, 'transporter')
let afterOne = (await transportService.trip(trip.id))!
check('one approval is not enough', afterOne.members.length === 1)

await transportService.approveJoin(join.id, 'lead')
const joined = (await transportService.trip(trip.id))!
check('both approvals put the lot on board', joined.members.length === 2)

const leadBefore = quote.price
const leadAfter = joined.members.find((m) => m.farmerId === ramesh.id)!.cost
const joinerCost = joined.members.find((m) => m.farmerId === sunita.id)!.cost
check('lead farmer now pays less', leadAfter < leadBefore, `${rupees(leadBefore)} → ${rupees(leadAfter)}`)
check('joiner pays a share', joinerCost > 0, rupees(joinerCost))
// The agreed price is split per kilo; the detour is not. So the joiner's bill
// is their weight-share plus their own detour, and the two parts have to
// reconcile exactly.
const detourCharge = nearby[0].detourCharge
const joinerBaseShare = joinerCost - detourCharge
check(
  'the agreed price is split by weight',
  Math.abs(leadAfter / 600 - joinerBaseShare / 300) < 0.05,
  `${(leadAfter / 600).toFixed(2)} vs ${(joinerBaseShare / 300).toFixed(2)} per kg on the agreed price`,
)
check(
  'the joiner alone pays for their detour',
  detourCharge > 0 && Math.abs(leadAfter + joinerBaseShare - quote.price) < 2,
  `${rupees(detourCharge)} detour on top of a ${rupees(joinerBaseShare)} share`,
)

// A village well off the line should be refused, not offered a bad deal.
const farLot = await farmService.createLot({
  farmerId: sunita.id,
  cropId: 'onion',
  weightKg: 300,
  harvestOn: new Date().toISOString().slice(0, 10),
  pickup: faraway,
})
const farOffers = await transportService.tripsNear(farLot.pickup, farLot.weightKg, sunita.id)
check(
  'a detour that wipes out the saving is not offered',
  farOffers.length === 0,
  `${faraway.name} is too far off the route`,
)
check('route grew to collect the second lot', joined.route.distanceKm > trip.baseDistanceKm)
check('capacity respected', joined.members.reduce((s, m) => s + m.weightKg, 0) <= joined.capacityKg)

// -------------------------------------------------------------- delivery

for (let i = 0; i < 6; i++) await transportService.advance(trip.id)
const delivered = (await transportService.trip(trip.id))!
check('trip reaches delivered', delivered.status === 'delivered')
check(
  'both lots marked delivered',
  (await farmService.lot(lot.id))!.status === 'delivered' &&
    (await farmService.lot(sunitaLot.id))!.status === 'delivered',
)
const rajAfter = await accountService.get(raj.id)
check('transporter credited with the trip', rajAfter!.completedTrips === 1)

console.log()
console.log(
  `Trip to ${MANDI_BY_ID.get(joined.mandiId)?.label}: ${joined.members.length} farmers, ` +
    `${weight(joined.members.reduce((s, m) => s + m.weightKg, 0))} on a ${weight(joined.capacityKg)} truck.`,
)
console.log()
console.log(failures ? `${failures} checks failed` : 'the whole flow works')
process.exit(failures ? 1 : 0)
