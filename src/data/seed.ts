import type {
  CalendarDay,
  EquipmentCategory,
  EquipmentListing,
  EquipmentRequest,
  Field,
  HarvestLot,
  Party,
  Place,
  ReturnLoad,
  TransportRequest,
  Vehicle,
} from '@/types/domain'
import { CROPS, cropById } from './crops'
import { MANDI_BY_ID, NASHIK, VILLAGES } from './geography'
import { tradableCommodities } from './prices'

/**
 * The seeded world.
 *
 * Everything is generated from a fixed seed, so the app opens identically on
 * every machine and every reload - but it is generated, not written out by
 * hand. Aggregation and demand pooling search this pool for real (see
 * docs/adr/0004): change the crop, the weight or the hour and different
 * neighbours come back.
 */

function mulberry32(seed: number) {
  return function random() {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const rand = mulberry32(20260829)
const pick = <T,>(items: readonly T[]): T => items[Math.floor(rand() * items.length)]
const between = (lo: number, hi: number) => lo + rand() * (hi - lo)
const intBetween = (lo: number, hi: number) => Math.floor(between(lo, hi + 1))
const round = (n: number, to: number) => Math.round(n / to) * to

const FIRST_NAMES = [
  'Ramesh', 'Sunil', 'Vikas', 'Nitin', 'Balasaheb', 'Ganesh', 'Popat', 'Kailas',
  'Sanjay', 'Dattatray', 'Machhindra', 'Bhausaheb', 'Ravindra', 'Shivaji', 'Anil',
  'Pandurang', 'Sandeep', 'Yogesh', 'Rahul', 'Prakash', 'Ashok', 'Vitthal',
  'Sunita', 'Mangala', 'Chhaya', 'Vaishali', 'Rekha', 'Archana', 'Jyoti', 'Sarika',
]
const SURNAMES = [
  'Pawar', 'Shinde', 'Jadhav', 'Patil', 'Deshmukh', 'More', 'Gaikwad', 'Bhosale',
  'Sonawane', 'Wagh', 'Kadam', 'Thorat', 'Ahire', 'Borse', 'Nikam', 'Chavan',
  'Kale', 'Salunkhe', 'Ghuge', 'Dhage', 'Aher', 'Gadakh',
]

function name(): string {
  return `${pick(FIRST_NAMES)} ${pick(SURNAMES)}`
}

function phone(): string {
  return `+91 9${intBetween(100000000, 899999999)}`
}

function nearby(origin: Place, maxKm: number): Place {
  // Roughly 111 km per degree of latitude; longitude shrinks with latitude.
  const dLat = between(-maxKm, maxKm) / 111
  const dLng = between(-maxKm, maxKm) / (111 * Math.cos((origin.lat * Math.PI) / 180))
  return { ...origin, lat: origin.lat + dLat, lng: origin.lng + dLng }
}

function trustFor(score: number) {
  return {
    completedBookings: intBetween(4, 120),
    averageRating: Math.round((3.4 + (score / 100) * 1.5) * 10) / 10,
    cancellationRate: Math.round((1 - score / 100) * 0.18 * 100) / 100,
    verified: score > 62,
    complaints: score > 80 ? 0 : intBetween(0, 3),
    onTimeRate: Math.round((0.7 + (score / 100) * 0.28) * 100) / 100,
  }
}

function party(role: Party['role'], place: Place, id: string): Party {
  const trustScore = intBetween(58, 97)
  return {
    id,
    name: name(),
    role,
    phone: phone(),
    place,
    verified: trustScore > 62,
    trustScore,
    trust: trustFor(trustScore),
  }
}

function isoDate(offsetDays: number): string {
  const d = new Date(TODAY)
  d.setDate(d.getDate() + offsetDays)
  return d.toISOString().slice(0, 10)
}

function isoAt(offsetDays: number, hour: number): string {
  const d = new Date(TODAY)
  d.setDate(d.getDate() + offsetDays)
  d.setHours(hour, 0, 0, 0)
  return d.toISOString()
}

/**
 * The snapshot's arrival date, not the wall clock. The demo must line up with
 * the prices it is quoting even if the laptop is opened a week later.
 */
export const TODAY = new Date('2026-08-29T06:00:00+05:30')

// ---------------------------------------------------------------- the farmer

const HOME_VILLAGE: Place = VILLAGES.find((v) => v.name === 'Niphad')!

export const YOU: Party = {
  id: 'farmer-you',
  name: 'Ramesh Pawar',
  role: 'farmer',
  phone: '+91 98220 41125',
  place: HOME_VILLAGE,
  verified: true,
  trustScore: 91,
  trust: {
    completedBookings: 34,
    averageRating: 4.7,
    cancellationRate: 0.03,
    verified: true,
    complaints: 0,
    onTimeRate: 0.97,
  },
}

// ---------------------------------------------------------------- population

/** Only crops that two or more located mandis actually priced today. */
const COMPARABLE = new Set(tradableCommodities())
const SEEDABLE_CROPS = CROPS.filter((c) => COMPARABLE.has(c.commodity))
const FALLBACK_CROP = SEEDABLE_CROPS[0] ?? CROPS[0]

/**
 * The onion belt. Niphad taluka and its neighbours are where Nashik's onion
 * actually comes from, so most farmers are placed there rather than spread
 * evenly across a district a hundred kilometres wide. Pooling depends on real
 * density: scatter the population uniformly and every farmer is alone.
 */
const BELT = ['Niphad', 'Ozar', 'Kasbe Sukene', 'Palkhed', 'Vinchur', 'Lakhalgaon', 'Mohadi']
const BELT_VILLAGES = VILLAGES.filter((v) => BELT.includes(v.name))

function farmerHome(): Place {
  return rand() < 0.6 ? nearby(pick(BELT_VILLAGES), 5) : nearby(pick(VILLAGES), 4)
}

export const FARMERS: Party[] = Array.from({ length: 240 }, (_, i) =>
  party('farmer', farmerHome(), `farmer-${i + 1}`),
)

export const TRANSPORTERS: Party[] = Array.from({ length: 14 }, (_, i) =>
  party('transporter', nearby(pick(VILLAGES), 6), `transporter-${i + 1}`),
)

export const OWNERS: Party[] = Array.from({ length: 26 }, (_, i) =>
  party('owner', nearby(pick(VILLAGES), 5), `owner-${i + 1}`),
)

export const ADMIN: Party = {
  id: 'admin-1',
  name: 'FarmApp Operations',
  role: 'admin',
  phone: '+91 20 4000 1000',
  place: NASHIK,
  verified: true,
  trustScore: 100,
  trust: trustFor(100),
}

export const PARTIES: Party[] = [YOU, ...FARMERS, ...TRANSPORTERS, ...OWNERS, ADMIN]
export const PARTY_BY_ID = new Map(PARTIES.map((p) => [p.id, p]))

// ---------------------------------------------------------------- vehicles

const VEHICLE_SPECS: {
  kind: Vehicle['kind']
  label: string
  capacityKg: number
  ratePerKm: number
  fixedCharge: number
  fuelKmPerLitre: number
  refrigerated: boolean
}[] = [
  { kind: 'tempo', label: 'Tempo', capacityKg: 900, ratePerKm: 22, fixedCharge: 350, fuelKmPerLitre: 14, refrigerated: false },
  { kind: 'mini-truck', label: 'Mini truck', capacityKg: 2000, ratePerKm: 31, fixedCharge: 500, fuelKmPerLitre: 10, refrigerated: false },
  { kind: 'truck', label: 'Truck', capacityKg: 5000, ratePerKm: 44, fixedCharge: 800, fuelKmPerLitre: 6.5, refrigerated: false },
  { kind: 'reefer', label: 'Refrigerated truck', capacityKg: 3500, ratePerKm: 62, fixedCharge: 1400, fuelKmPerLitre: 5.5, refrigerated: true },
]

export const VEHICLES: Vehicle[] = TRANSPORTERS.flatMap((t, i) => {
  const count = i < 4 ? 2 : 1
  return Array.from({ length: count }, (_, j) => {
    const spec = VEHICLE_SPECS[(i + j) % VEHICLE_SPECS.length]
    return {
      id: `vehicle-${i + 1}-${j + 1}`,
      transporterId: t.id,
      kind: spec.kind,
      label: spec.label,
      registration: `MH 15 ${String.fromCharCode(65 + intBetween(0, 25))}${String.fromCharCode(65 + intBetween(0, 25))} ${intBetween(1000, 9999)}`,
      capacityKg: spec.capacityKg,
      refrigerated: spec.refrigerated,
      ratePerKm: spec.ratePerKm,
      fixedCharge: spec.fixedCharge,
      fuelKmPerLitre: spec.fuelKmPerLitre,
      place: nearby(t.place, 3),
      rating: Math.round(between(3.6, 5) * 10) / 10,
    }
  })
})

// ---------------------------------------------------------------- fields and lots

const ONION = SEEDABLE_CROPS.find((c) => c.id === 'onion')

export const FIELDS: Field[] = FARMERS.slice(0, 190).map((f, i) => {
  // In season, the belt is overwhelmingly onion. A uniform draw across ten crops
  // would leave nobody to pool with on any given day.
  const crop =
    ONION && rand() < 0.55 ? ONION : pick(SEEDABLE_CROPS.length ? SEEDABLE_CROPS : CROPS)
  const score = intBetween(58, 96)
  return {
    id: `field-${i + 1}`,
    farmerId: f.id,
    name: `${crop.label} plot`,
    cropId: crop.id,
    areaAcres: Math.round(between(0.5, 6) * 10) / 10,
    sownOn: isoDate(-intBetween(60, 130)),
    place: nearby(f.place, 1.5),
    health: {
      score,
      diseaseRisk: score > 85 ? 'low' : score > 70 ? 'medium' : 'high',
      pestRisk: rand() > 0.7 ? 'medium' : 'low',
      waterStress: rand() > 0.8 ? 'medium' : 'low',
      nutrientRisk: rand() > 0.75 ? 'medium' : 'low',
      note: 'Prototype assessment from sowing date, crop stage and the local weather profile.',
    },
  }
})

/** Your own field - onion, because that is what Nashik is trading today. */
export const YOUR_FIELD: Field = {
  id: 'field-you',
  farmerId: YOU.id,
  name: 'Kharip onion, north plot',
  cropId: (SEEDABLE_CROPS.find((c) => c.id === 'onion') ?? FALLBACK_CROP).id,
  areaAcres: 2.5,
  sownOn: isoDate(-104),
  place: HOME_VILLAGE,
  health: {
    score: 88,
    diseaseRisk: 'low',
    pestRisk: 'medium',
    waterStress: 'low',
    nutrientRisk: 'medium',
    note: 'Thrips pressure typical for the season. Bulbs sized and curing well.',
  },
}

export const ALL_FIELDS = [YOUR_FIELD, ...FIELDS]

export const YOUR_LOT: HarvestLot = {
  id: 'lot-you-1',
  farmerId: YOU.id,
  fieldId: YOUR_FIELD.id,
  cropId: YOUR_FIELD.cropId,
  // A part-lot off 2.5 acres. Small enough that a mini truck has room for
  // pooling partners, which is what a smallholder actually brings to a mandi.
  weightKg: 650,
  harvestOn: isoDate(1),
  pickup: HOME_VILLAGE,
  status: 'planned',
}

/**
 * The pool. Roughly two hundred open Transport Requests across the district,
 * clustered in time the way a harvest actually clusters.
 */
export const TRANSPORT_POOL: TransportRequest[] = FIELDS.map((field, i) => {
  const crop = cropById(field.cropId)
  const dayOffset = intBetween(0, 3)
  const startHour = pick([5, 6, 6, 7, 7, 8, 9, 15, 16])
  return {
    id: `request-${i + 1}`,
    lotId: `lot-${i + 1}`,
    farmerId: field.farmerId,
    cropId: crop.id,
    // Most smallholders bring a part-lot to the mandi; a minority bring a full
    // trolley. A pool of uniformly large lots leaves no room to pool at all.
    weightKg: round(rand() < 0.8 ? between(140, 800) : between(900, 1800), 20),
    pickup: field.place,
    windowStart: isoAt(dayOffset, startHour),
    windowEnd: isoAt(dayOffset, startHour + 4),
    status: 'open' as const,
  }
})

// ---------------------------------------------------------------- equipment

const EQUIPMENT_MODELS: Record<EquipmentCategory, { brand: string; name: string; rate: number }[]> = {
  tractor: [
    { brand: 'Mahindra', name: '575 DI XP Plus', rate: 650 },
    { brand: 'Swaraj', name: '744 FE', rate: 700 },
    { brand: 'John Deere', name: '5050 D', rate: 800 },
    { brand: 'Sonalika', name: 'DI 745 III', rate: 620 },
  ],
  rotavator: [
    { brand: 'Shaktiman', name: 'Regular Rotavator 7ft', rate: 900 },
    { brand: 'Maschio', name: 'Virat Plus', rate: 1000 },
  ],
  seeder: [{ brand: 'Landforce', name: 'Seed cum Fertiliser Drill', rate: 750 }],
  sprayer: [
    { brand: 'Aspee', name: 'Boom Sprayer', rate: 450 },
    { brand: 'Kisankraft', name: 'Power Sprayer', rate: 380 },
  ],
  harvester: [{ brand: 'Kartar', name: '4000 Combine', rate: 2200 }],
  thresher: [{ brand: 'Dashmesh', name: 'Multicrop Thresher', rate: 850 }],
  cultivator: [{ brand: 'Fieldking', name: 'Rigid Cultivator 9 tyne', rate: 520 }],
  plough: [{ brand: 'Lemken', name: 'Reversible MB Plough', rate: 600 }],
}

const CATEGORIES = Object.keys(EQUIPMENT_MODELS) as EquipmentCategory[]

function calendar(): CalendarDay[] {
  return Array.from({ length: 14 }, (_, i) => {
    const roll = rand()
    return {
      date: isoDate(i),
      state: roll > 0.82 ? 'booked' : roll > 0.76 ? 'maintenance' : 'available',
    }
  })
}

export const LISTINGS: EquipmentListing[] = OWNERS.flatMap((owner, i) => {
  const count = i < 6 ? 3 : i < 14 ? 2 : 1
  return Array.from({ length: count }, (_, j) => {
    const category = CATEGORIES[(i + j) % CATEGORIES.length]
    const model = pick(EQUIPMENT_MODELS[category])
    const rating = Math.round(between(3.5, 5) * 10) / 10
    return {
      id: `listing-${i + 1}-${j + 1}`,
      ownerId: owner.id,
      category,
      name: model.name,
      brand: model.brand,
      ratePerHour: round(model.rate * between(0.85, 1.2), 10),
      condition: rating > 4.6 ? 'excellent' : rating > 4 ? 'good' : 'fair',
      place: nearby(owner.place, 2),
      operatorAvailable: rand() > 0.25,
      operatorRatePerHour: round(between(120, 220), 10),
      transportAvailable: rand() > 0.4,
      transportCharge: round(between(300, 900), 50),
      rating,
      totalBookings: intBetween(3, 96),
      lastServicedOn: isoDate(-intBetween(5, 70)),
      nextServiceDueOn: isoDate(intBetween(5, 60)),
      reportedIssues: rand() > 0.85 ? 1 : 0,
      calendar: calendar(),
    }
  })
})

/**
 * Open Equipment Requests. Deliberately weighted towards rotavators in the
 * Niphad cluster, because that is where the Demand Alert and the Group Booking
 * both come from - and both are computed from these records, not staged.
 */
export const EQUIPMENT_REQUESTS: EquipmentRequest[] = [
  // Rotavator demand around Niphad, concentrated on two days. Post-monsoon land
  // preparation really does bunch like this, and it is what lets a Demand Alert
  // and a Group Booking form from the records rather than be written out.
  ...Array.from({ length: 7 }, (_, i) => ({
    id: `eq-request-rota-${i + 1}`,
    farmerId: FARMERS[i].id,
    category: 'rotavator' as EquipmentCategory,
    place: nearby(HOME_VILLAGE, 6),
    date: isoDate(i % 2 === 0 ? 2 : 3),
    hours: intBetween(2, 3),
    budgetPerHour: round(between(800, 1200), 50),
    status: 'open' as const,
  })),
  ...Array.from({ length: 22 }, (_, i) => ({
    id: `eq-request-${i + 1}`,
    farmerId: FARMERS[20 + i].id,
    category: pick(CATEGORIES),
    place: nearby(pick(VILLAGES), 5),
    date: isoDate(intBetween(0, 8)),
    hours: intBetween(2, 6),
    budgetPerHour: round(between(400, 1600), 50),
    status: 'open' as const,
  })),
]

// ---------------------------------------------------------------- return loads

export const RETURN_LOADS: ReturnLoad[] = [
  {
    id: 'return-1',
    vehicleRegistration: VEHICLES[2].registration,
    fromPlace: MANDI_BY_ID.get('pune-moshi')!.place,
    toPlace: HOME_VILLAGE,
    outboundCargo: 'Fertiliser and seed to Niphad',
    cargo: 'Onion, 1.6 t to Pune (Moshi)',
    weightKg: 1600,
    farmerSaving: 2240,
    transporterEarning: 3100,
    emptyKmAvoided: 208,
  },
  {
    id: 'return-2',
    vehicleRegistration: VEHICLES[5].registration,
    fromPlace: MANDI_BY_ID.get('sambhajinagar')!.place,
    toPlace: VILLAGES.find((v) => v.name === 'Chandwad')!,
    outboundCargo: 'Cattle feed to Chandwad',
    cargo: 'Pomegranate, 900 kg to Chh. Sambhajinagar',
    weightKg: 900,
    farmerSaving: 1180,
    transporterEarning: 1750,
    emptyKmAvoided: 142,
  },
]
