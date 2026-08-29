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

export interface Party {
  id: Id
  name: string
  role: Role
  phone: string
  place: Place
  verified: boolean
  trustScore: number // 0-100
  trust: TrustBreakdown
}

export interface TrustBreakdown {
  completedBookings: number
  averageRating: number // 0-5
  cancellationRate: number // 0-1
  verified: boolean
  complaints: number
  onTimeRate: number // 0-1
}

// ---------------------------------------------------------------- crops

/** A commodity type. Not an instance of a planting - that is a Field. */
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
  /** Fraction of weight lost per hour in transit at the reference temperature. */
  lossPerHourAtReferenceTemp: number
  /** Degrees C at which the above rate holds. */
  referenceTempC: number
  /** Multiplier applied per degree C above the reference. */
  tempSensitivityPerDegreeC: number
  /** Baseline handling loss at loading and unloading, regardless of distance. */
  handlingLoss: number
  /** Published all-India post-harvest loss for this commodity, for citation. */
  publishedAnnualLossPct: number
  source: string
}

// ---------------------------------------------------------------- the spine

export interface Field {
  id: Id
  farmerId: Id
  name: string
  cropId: Id
  areaAcres: number
  sownOn: string
  place: Place
  health: FieldHealth
}

export interface FieldHealth {
  score: number // 0-100
  diseaseRisk: RiskLevel
  pestRisk: RiskLevel
  waterStress: RiskLevel
  nutrientRisk: RiskLevel
  note: string
}

export type RiskLevel = 'low' | 'medium' | 'high'

/**
 * The spine. A specific quantity of one crop, from one field, expected to be
 * harvested on a given date at a given pickup location.
 */
export interface HarvestLot {
  id: Id
  farmerId: Id
  fieldId: Id
  cropId: Id
  weightKg: Kilograms
  harvestOn: string
  pickup: Place
  status: LotStatus
}

export type LotStatus = 'planned' | 'planning-transport' | 'booked' | 'in-transit' | 'sold'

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
 * A mandi evaluated end to end for one lot: its own aggregation, its own route,
 * its own spoilage. See docs/adr/0001 - nothing here is an approximation shared
 * across candidates.
 */
export interface CandidateMandi {
  mandi: Mandi
  price: ModalPrice
  grossRevenue: Rupees
  route: RouteResult
  transportCost: Rupees
  /** What this farmer would pay alone, for the pooling comparison. */
  transportCostSolo: Rupees
  aggregation: AggregationResult
  spoilage: SpoilageResult
  lossValue: Rupees
  netRealization: Rupees
  vehicle: Vehicle
  rank: number
  recommended: boolean
}

// ---------------------------------------------------------------- transport

export type VehicleKind = 'tempo' | 'mini-truck' | 'truck' | 'reefer'

export interface Vehicle {
  id: Id
  transporterId: Id
  kind: VehicleKind
  label: string
  registration: string
  capacityKg: Kilograms
  refrigerated: boolean
  ratePerKm: Rupees
  fixedCharge: Rupees
  fuelKmPerLitre: number
  place: Place
  rating: number
}

/** One farmer's need to move one lot within a time window. */
export interface TransportRequest {
  id: Id
  lotId: Id
  farmerId: Id
  cropId: Id
  weightKg: Kilograms
  pickup: Place
  windowStart: string
  windowEnd: string
  status: 'open' | 'pooled' | 'booked' | 'delivered'
}

/** Several Transport Requests pooled into one vehicle trip. */
export interface AggregationResult {
  partners: PooledRequest[]
  totalWeightKg: Kilograms
  /** This farmer's share of the pooled cost, by weight. */
  yourSharePct: number
  collectionPoint: Place | null
  soloCost: Rupees
  pooledCost: Rupees
  saving: Rupees
}

export interface PooledRequest {
  request: TransportRequest
  farmerName: string
  distanceFromYouKm: Kilometres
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
  /** Fraction of weight expected unsellable on arrival, 0-1. */
  spoilage: number
  riskLevel: RiskLevel
  score: number // 0-100, higher is worse
  transitHours: number
  temperatureC: number
  factors: { label: string; contribution: number; detail: string }[]
  advice: string[]
}

export type TripStatus = 'assigned' | 'pickup' | 'in-transit' | 'delivered'

export interface TripEvent {
  at: string
  label: string
  done: boolean
}

export interface Trip {
  id: Id
  vehicleId: Id
  transporterId: Id
  lotId: Id
  route: RouteResult
  requestIds: Id[]
  mandiId: Id
  status: TripStatus
  progress: number // 0-1 along the route
  events: TripEvent[]
}

/** Cargo matched to a vehicle's otherwise-empty return leg. */
export interface ReturnLoad {
  id: Id
  vehicleRegistration: string
  fromPlace: Place
  toPlace: Place
  outboundCargo: string
  cargo: string
  weightKg: Kilograms
  farmerSaving: Rupees
  transporterEarning: Rupees
  emptyKmAvoided: Kilometres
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

export interface CalendarDay {
  date: string
  state: 'available' | 'booked' | 'maintenance'
}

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
  rating: number
  totalBookings: number
  lastServicedOn: string
  nextServiceDueOn: string
  reportedIssues: number
  calendar: CalendarDay[]
}

export interface EquipmentBooking {
  id: Id
  listingId: Id
  farmerId: Id
  lotId: Id | null
  date: string
  startHour: number
  endHour: number
  withOperator: boolean
  withTransport: boolean
  equipmentCost: Rupees
  operatorCost: Rupees
  transportCost: Rupees
  total: Rupees
  groupBookingId: Id | null
}

/** A stated need no current listing satisfies. */
export interface EquipmentRequest {
  id: Id
  farmerId: Id
  category: EquipmentCategory
  place: Place
  date: string
  hours: number
  budgetPerHour: Rupees
  status: 'open' | 'matched'
}

export interface DemandAlert {
  category: EquipmentCategory
  requests: EquipmentRequest[]
  centre: Place
  radiusKm: Kilometres
  fromDate: string
  toDate: string
}

/** Several Equipment Requests pooled onto one listing within a single day. */
export interface GroupBooking {
  id: Id
  listingId: Id
  date: string
  members: { farmerId: Id; farmerName: string; hours: number; distanceKm: number }[]
  totalHours: number
  soloCostEach: Rupees
  pooledCostEach: Rupees
  savingEach: Rupees
}

// ---------------------------------------------------------------- scoring

export interface MatchFactor {
  label: string
  weight: number
  score: number // 0-1
  detail: string
}

export interface MatchScore {
  score: number // 0-100
  factors: MatchFactor[]
}

export interface ScoredListing {
  listing: EquipmentListing
  owner: Party
  distanceKm: Kilometres
  match: MatchScore
  estimatedTotal: Rupees
}

export interface ScoredVehicle {
  vehicle: Vehicle
  transporter: Party
  distanceKm: Kilometres
  match: MatchScore
  cost: Rupees
}

// ---------------------------------------------------------------- plan

export interface FarmPlanStep {
  at: string
  title: string
  detail: string
}

export interface FarmPlan {
  lot: HarvestLot
  crop: Crop
  steps: FarmPlanStep[]
  recommendation: CandidateMandi
  alternatives: CandidateMandi[]
  equipment: ScoredListing | null
  grossRevenue: Rupees
  netRealization: Rupees
  savingVsSolo: Rupees
  savingVsHighestPrice: Rupees
}
