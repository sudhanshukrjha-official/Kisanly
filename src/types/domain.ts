// The vocabulary here is fixed by CONTEXT.md. If you want to rename something,
// change the glossary first and this file second.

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
 * A mandi evaluated end to end for one lot: its own route and its own spoilage.
 * See docs/adr/0001 - nothing here is shared across candidates.
 *
 * Before a transporter has quoted, the transport figure is an estimate from a
 * published hire rate and says so. Once a quote is accepted, the real number
 * replaces it.
 */
export interface CandidateMandi {
  mandi: Mandi
  price: ModalPrice
  grossRevenue: Rupees
  route: RouteResult
  transportCost: Rupees
  transportIsEstimate: boolean
  spoilage: SpoilageResult
  lossValue: Rupees
  netRealization: Rupees
  rank: number
  recommended: boolean
}

// ---------------------------------------------------------------- transport

export type VehicleKind = 'tempo' | 'mini-truck' | 'truck' | 'reefer'

/** A vehicle class, with the published hire rates estimates are built from. */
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

/** One farmer's need to move one lot, published for transporters to quote on. */
export interface TransportRequest {
  id: Id
  lotId: Id
  farmerId: Id
  cropId: Id
  weightKg: Kilograms
  pickup: Place
  destinationMandiId: Id
  windowStart: string
  windowEnd: string
  status: 'open' | 'booked' | 'cancelled'
  createdAt: string
}

/** A transporter's offer against a request. The farmer decides. */
export interface Quote {
  id: Id
  requestId: Id
  transporterId: Id
  vehicleId: Id
  price: Rupees
  note: string
  status: 'pending' | 'accepted' | 'declined'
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
  transitHours: number
  temperatureC: number
  factors: { label: string; contribution: number; detail: string }[]
  advice: string[]
}

/** One farmer's lot riding on a trip, with their share of the bill. */
export interface TripMember {
  lotId: Id
  farmerId: Id
  farmerName: string
  cropId: Id
  weightKg: Kilograms
  pickup: Place
  /**
   * What this farmer pays: their weight-share of the agreed price, plus the
   * detour they personally caused. Their share of the agreed price falls every
   * time somebody else joins.
   */
  cost: Rupees
  /** What this farmer would have paid hiring a vehicle of their own. */
  costAlone: Rupees
  /** Extra kilometres the truck runs solely to collect this member. */
  detourKm: Kilometres
  isLead: boolean
  joinedAt: string
}

export type TripStatus = 'booked' | 'pickup' | 'in-transit' | 'delivered'

export interface TripEvent {
  at: string
  label: string
  done: boolean
}

/**
 * A booked vehicle going from a set of pickups to one mandi. Spare capacity is
 * published: any farmer near the route can ask to put a lot on it.
 */
export interface Trip {
  id: Id
  vehicleId: Id
  transporterId: Id
  mandiId: Id
  capacityKg: Kilograms
  /** The price agreed with the lead farmer, before anyone else joined. */
  agreedPrice: Rupees
  /**
   * The route distance that price was agreed for. Kept because the route grows
   * as lots join, and the per-kilometre rate has to stay the one both sides
   * shook hands on.
   */
  baseDistanceKm: Kilometres
  route: RouteResult
  members: TripMember[]
  status: TripStatus
  events: TripEvent[]
  createdAt: string
}

/**
 * A farmer asking to put a lot on somebody else's booked trip. Both the
 * transporter, who owns the capacity, and the lead farmer, whose trip it is,
 * have to agree.
 */
export interface JoinRequest {
  id: Id
  tripId: Id
  lotId: Id
  farmerId: Id
  farmerName: string
  weightKg: Kilograms
  pickup: Place
  /** Extra kilometres the truck must travel to collect this lot. */
  detourKm: Kilometres
  message: string
  transporterApproved: boolean | null
  leadFarmerApproved: boolean | null
  status: 'pending' | 'accepted' | 'declined'
  createdAt: string
}

/** A trip with spare capacity whose route passes near a given place. */
export interface NearbyTrip {
  trip: Trip
  vehicle: Vehicle
  transporter: Account
  mandi: Mandi
  leadFarmer: string
  remainingKg: Kilograms
  detourKm: Kilometres
  /** How close the existing route already comes to you. */
  nearestApproachKm: Kilometres
  /** What your share would be if you joined with this weight. */
  estimatedShare: Rupees
  /** What the same lot would cost on a vehicle of its own. */
  soloCost: Rupees
  /** The detour portion of that share, shown separately so it is not a surprise. */
  detourCharge: Rupees
  /** What the existing members would save if you joined. */
  savingForOthers: Rupees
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
