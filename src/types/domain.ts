// The vocabulary here is fixed by CONTEXT.md. If you want to rename something,
// change the glossary first and this file second.
//
// CONTEXT.md also carries a Retired vocabulary section. Quote, Agreed Price,
// Lead Farmer, Detour, Join Request and Corridor named a design this app no
// longer has (docs/adr/0006, docs/adr/0007). They must not come back.

export type Id = string
export type Rupees = number
export type Kilograms = number
export type Kilometres = number
export type Minutes = number

export interface GeoPoint {
  lat: number
  lng: number
}

export interface Place extends GeoPoint {
  name: string
  taluka?: string
  district: string
}

// ---------------------------------------------------------------- people

export type Role = 'farmer' | 'owner' | 'transporter' | 'admin'

/**
 * Somebody who registered on this device. There is no server and no password
 * (docs/adr/0002, docs/adr/0005) - an account is a name, a phone number, a role
 * and a village, and signing in means choosing one.
 */
export interface Account {
  id: Id
  name: string
  role: Role
  phone: string
  place: Place
  createdAt: string
  /** Earned, not given: it starts unverified and rises with completed trips. */
  verified: boolean
  completedTrips: number
  ratingTotal: number
  ratingCount: number
}

// ---------------------------------------------------------------- crops

/** A commodity type. Not an instance of a planting. */
export interface Crop {
  id: Id
  /** Must match the Agmarknet `commodity` string so prices join cleanly. */
  commodity: string
  label: string
  perishability: Perishability
}

/**
 * A crop's inherent rate of quality loss under elapsed time and temperature.
 * Constants are anchored to published Indian post-harvest loss studies - see
 * src/data/crops.ts for the per-crop citation.
 */
export interface Perishability {
  lossPerHourAtReferenceTemp: number
  referenceTempC: number
  tempSensitivityPerDegreeC: number
  handlingLoss: number
  publishedAnnualLossPct: number
  source: string
}

// ---------------------------------------------------------------- the spine

/**
 * The spine. A specific quantity of one crop, from one farmer, expected to be
 * harvested on a given date at a given pickup location.
 *
 * Atomic. A lot is never split across two trips: every downstream figure is a
 * figure about a whole lot, and half a lot would make Net Realization a number
 * about something the farmer does not own. A farmer wanting to split creates
 * two lots.
 */
export interface HarvestLot {
  id: Id
  farmerId: Id
  cropId: Id
  weightKg: Kilograms
  harvestOn: string
  pickup: Place
  status: LotStatus
  createdAt: string
}

export type LotStatus =
  | 'planned'
  | 'seeking-transport'
  | 'booked'
  | 'in-transit'
  | 'delivered'

export type RiskLevel = 'low' | 'medium' | 'high'

// ---------------------------------------------------------------- markets

export interface Mandi {
  id: Id
  /** Exactly as Agmarknet spells it, so the snapshot join is not fuzzy. */
  market: string
  label: string
  district: string
  place: Place
}

/** One day's published prices for one commodity at one mandi. */
export interface ModalPrice {
  mandiId: Id
  commodity: string
  /** Rupees per kg. The quintal conversion happens once, at ingestion. */
  pricePerKg: Rupees
  minPerKg: Rupees
  maxPerKg: Rupees
  arrivalDate: string
}

/**
 * A mandi evaluated end to end for one lot: its own route, its own wait, its
 * own spoilage. See docs/adr/0001 - nothing here is shared across candidates.
 *
 * Evaluated under one Transport Type, because the ranking genuinely changes
 * between them: the Pool Rate is linear in distance while a Hire Rate is mostly
 * fixed, so pooling pulls the recommendation toward nearer mandis
 * (docs/adr/0008).
 */
export interface CandidateMandi {
  mandi: Mandi
  price: ModalPrice
  transportType: TransportType
  grossRevenue: Rupees
  route: RouteResult
  transportCost: Rupees
  /** Days the lot waits before departure under this transport type. */
  waitDays: number
  spoilage: SpoilageResult
  lossValue: Rupees
  netRealization: Rupees
  /** True when some transporter has a Lane running to this mandi. */
  served: boolean
  rank: number
  recommended: boolean
}

// ---------------------------------------------------------------- transport

export type VehicleKind = 'tempo' | 'mini-truck' | 'truck' | 'reefer'

/**
 * The farmer's choice, made before a request is published. It changes the
 * price, who else is aboard, and how long the lot waits for departure.
 */
export type TransportType = 'dedicated' | 'pool'

/** A vehicle class, with the published hire rates dedicated prices are built from. */
export interface VehicleClass {
  kind: VehicleKind
  label: string
  capacityKg: Kilograms
  ratePerKm: Rupees
  fixedCharge: Rupees
  fuelKmPerLitre: number
  refrigerated: boolean
}

/** A vehicle a transporter registered. */
export interface Vehicle {
  id: Id
  transporterId: Id
  kind: VehicleKind
  label: string
  registration: string
  capacityKg: Kilograms
  refrigerated: boolean
  createdAt: string
}

/**
 * A transporter's declared service: where they start, where they run to, what
 * they run, and how far they will go to collect.
 *
 * Requests reach a transporter through a lane, never through a broadcast to
 * everybody. Without a declared destination there is no pooling at all, because
 * pooling is exactly several farmers going to the same place.
 */
export interface Lane {
  id: Id
  transporterId: Id
  vehicleId: Id
  base: Place
  destinationMandiId: Id
  /** How far from the base this transporter will travel to collect a lot. */
  collectionRadiusKm: Kilometres
  active: boolean
  createdAt: string
}

/**
 * A farmer publishing one lot for transporters: the lot, the destination, the
 * transport type, the pickup window, and the price the platform has already
 * fixed. Nothing about it is negotiable (docs/adr/0006).
 */
export interface TransportRequest {
  id: Id
  lotId: Id
  farmerId: Id
  farmerName: string
  cropId: Id
  weightKg: Kilograms
  pickup: Place
  destinationMandiId: Id
  transportType: TransportType
  /** Pickup-to-mandi road distance, the distance the price was computed on. */
  distanceKm: Kilometres
  /** Fixed at publication from the Hire Rate or the Pool Rate. */
  price: Rupees
  windowStart: string
  windowEnd: string
  status: 'open' | 'accepted' | 'cancelled'
  /** Set when a transporter accepts. */
  tripId?: Id
  createdAt: string
}

export interface RouteLeg {
  from: Place
  to: Place
  distanceKm: Kilometres
  durationMin: Minutes
}

export interface RouteResult {
  stops: Place[]
  legs: RouteLeg[]
  distanceKm: Kilometres
  durationMin: Minutes
  fuelCost: Rupees
}

export interface SpoilageResult {
  spoilage: number
  riskLevel: RiskLevel
  score: number
  /** Hours between harvest and departure. Zero for a same-day dedicated run. */
  holdingHours: number
  transitHours: number
  temperatureC: number
  factors: { label: string; contribution: number; detail: string }[]
  advice: string[]
}

/**
 * One farmer's lot riding on a trip, at the price fixed when their request was
 * published. That price does not move because somebody else joined, or failed
 * to (docs/adr/0007).
 */
export interface TripMember {
  requestId: Id
  lotId: Id
  farmerId: Id
  farmerName: string
  cropId: Id
  weightKg: Kilograms
  pickup: Place
  /** The farmer's own pickup-to-mandi distance, which is what they paid on. */
  distanceKm: Kilometres
  price: Rupees
  /** The end of this member's pickup window. The earliest of these sets departBy. */
  windowEnd: string
  joinedAt: string
  /** Optional, recorded by the farmer after delivery. Skipping costs nothing. */
  actualPricePerKg?: Rupees
  actualWeightKg?: Kilograms
}

export type TripStatus = 'loading' | 'departed' | 'in-transit' | 'delivered'

export interface TripEvent {
  at: string
  label: string
  done: boolean
}

/**
 * A vehicle committed to one lane's destination for one departure, carrying
 * every request the transporter has accepted onto it.
 *
 * A dedicated hire is a trip too - created closed, one member, never admitting
 * a second. Both are a vehicle going to a mandi with lots on it, and forking
 * the type would fork every screen and every status transition for one boolean.
 */
export interface Trip {
  id: Id
  laneId: Id
  vehicleId: Id
  transporterId: Id
  mandiId: Id
  transportType: TransportType
  capacityKg: Kilograms
  /**
   * The latest this trip may leave: the earliest window end among its members.
   * Accepting a request with a tighter window pulls this forward, which is the
   * real cost of a marginal request and why the transporter is shown it.
   */
  departBy: string
  departedAt?: string
  route: RouteResult
  members: TripMember[]
  status: TripStatus
  events: TripEvent[]
  createdAt: string
}

/**
 * What a transporter is looking at when they decide. They cannot price around
 * the fill risk (docs/adr/0006), so the interface owes them the arithmetic.
 */
export interface TripEconomics {
  /** Sum of member prices already committed. */
  revenue: Rupees
  /** What the vehicle costs to run the current collecting route. */
  cost: Rupees
  margin: Rupees
  loadedKg: Kilograms
  capacityKg: Kilograms
  fillFraction: number
  /** Fill at which this trip stops losing money on its current route. */
  breakEvenKg: Kilograms
  departBy: string
}

/** An open request measured against one of a transporter's lanes. */
export interface LaneMatch {
  request: TransportRequest
  lane: Lane
  /** How far the pickup is from the lane's base. */
  distanceFromBaseKm: Kilometres
  /** Economics of the lane's current trip if this request were accepted. */
  after: TripEconomics
  /** Economics as they stand now. Null when no trip is loading yet. */
  before: TripEconomics | null
  /** Set when accepting would pull the departure date forward. */
  tightensDepartureTo?: string
  /**
   * Whether this trip could clear its costs at all on this vehicle - not
   * whether it does yet.
   *
   * A pooled trip that is merely empty is viable: more lots fix it, and waiting
   * for them is the job. A dedicated hire priced for a tempo and offered to a
   * mini truck is not: the price is fixed and it is below what the vehicle
   * costs to run, so no amount of patience helps.
   */
  viable: boolean
  unviableReason?: string
}

// ---------------------------------------------------------------- equipment

export type EquipmentCategory =
  | 'tractor'
  | 'rotavator'
  | 'seeder'
  | 'sprayer'
  | 'harvester'
  | 'thresher'
  | 'cultivator'
  | 'plough'

export interface EquipmentListing {
  id: Id
  ownerId: Id
  category: EquipmentCategory
  name: string
  brand: string
  ratePerHour: Rupees
  condition: 'excellent' | 'good' | 'fair'
  place: Place
  operatorAvailable: boolean
  operatorRatePerHour: Rupees
  transportAvailable: boolean
  transportCharge: Rupees
  createdAt: string
}

export interface EquipmentBooking {
  id: Id
  listingId: Id
  farmerId: Id
  date: string
  startHour: number
  endHour: number
  withOperator: boolean
  withTransport: boolean
  equipmentCost: Rupees
  operatorCost: Rupees
  transportCost: Rupees
  total: Rupees
  createdAt: string
}

/** A stated need no current listing satisfies. */
export interface EquipmentRequest {
  id: Id
  farmerId: Id
  farmerName: string
  category: EquipmentCategory
  place: Place
  date: string
  hours: number
  status: 'open' | 'matched'
  createdAt: string
}

export interface DemandAlert {
  category: EquipmentCategory
  requests: EquipmentRequest[]
  centre: Place
  radiusKm: Kilometres
  fromDate: string
  toDate: string
}

// ---------------------------------------------------------------- scoring

export interface MatchFactor {
  label: string
  weight: number
  score: number
  detail: string
}

export interface MatchScore {
  score: number
  factors: MatchFactor[]
}

export interface ScoredListing {
  listing: EquipmentListing
  owner: Account
  distanceKm: Kilometres
  match: MatchScore
  estimatedTotal: Rupees
}
