import type {
  CandidateMandi,
  Kilograms,
  Lane,
  LaneMatch,
  Place,
  TransportRequest,
  TransportType,
  Trip,
  TripEconomics,
  TripMember,
  Vehicle,
} from '@/types/domain'
import {
  addDays,
  currentDate,
  daysUntil,
  getWorld,
  id,
  mutate,
  now,
  respond,
} from './db'
import { CROP_BY_ID } from '@/data/crops'
import { MANDI_BY_ID } from '@/data/geography'
import { classFor, vehicleClass } from '@/data/vehicles'
import { roadDistanceKm } from '@/engine/geo'
import { observedRate, priceFor, priceTransport } from '@/engine/pricing'
import { rankBothTypes, rankMandis, type TypedRanking } from '@/engine/recommend'
import {
  collectingRoute,
  departByFor,
  distanceFromBaseKm,
  loadedKg,
  remainingKg,
  tripEconomics,
} from '@/engine/trip'

/**
 * The transport marketplace.
 *
 * A farmer publishes a request with the price already on it. Transporters with
 * a matching Lane see it and accept or leave it - there is no negotiation
 * (docs/adr/0006). Accepting puts the lot on a Trip, which keeps loading until
 * its departure deadline and then goes, full or not (docs/adr/0007).
 *
 * Every function here is async and returns the payload shape an HTTP API would
 * return. That is deliberate and must not be simplified away (docs/adr/0002).
 */

/** How late a farmer may pull out without penalty. */
export const FREE_CANCELLATION_HOURS = 12

/** A dedicated hire leaves as soon as it is arranged; nothing is waiting for it. */
export const DEDICATED_WAIT_DAYS = 0

function vehicleFor(vehicleId: string): Vehicle | undefined {
  return getWorld().vehicles.find((v) => v.id === vehicleId)
}

function classOf(vehicleId: string) {
  const vehicle = vehicleFor(vehicleId)
  return vehicleClass(vehicle?.kind ?? 'mini-truck')
}

function mandiPlace(mandiId: string): Place {
  const mandi = MANDI_BY_ID.get(mandiId)
  if (!mandi) throw new Error(`Unknown mandi ${mandiId}`)
  return mandi.place
}

/**
 * A trip whose deadline has passed departs, loaded or not.
 *
 * The transporter carries the fill risk and cannot walk away from it
 * (docs/adr/0007), so this is what that commitment looks like in code. On a
 * server this would be a scheduled job; here it runs before any read that
 * could show a stale state, which is the same thing without the server.
 */
function settleDue() {
  const nowIso = now()
  const due = getWorld().trips.filter(
    (t) => t.status === 'loading' && t.departBy <= nowIso && t.members.length > 0,
  )
  if (!due.length) return
  mutate((draft) => {
    for (const trip of draft.trips) {
      if (trip.status !== 'loading' || trip.departBy > nowIso || !trip.members.length) continue
      trip.status = 'departed'
      trip.departedAt = nowIso
      trip.events.push({ at: nowIso, label: 'Departed at the committed deadline', done: true })
      for (const member of trip.members) {
        const lot = draft.lots.find((l) => l.id === member.lotId)
        if (lot) lot.status = 'in-transit'
      }
    }
  })
}

function rebuildRoute(trip: Trip) {
  const vc = classOf(trip.vehicleId)
  trip.route = collectingRoute(
    trip.members.map((m) => m.pickup),
    mandiPlace(trip.mandiId),
    vc.fuelKmPerLitre,
  )
  trip.departBy = departByFor(trip.members) ?? trip.departBy
}

/** The trip a lane is currently loading, if it has one. */
function loadingTripOf(laneId: string): Trip | undefined {
  return getWorld().trips.find((t) => t.laneId === laneId && t.status === 'loading')
}

function hypotheticalEconomics(
  trip: Trip | undefined,
  lane: Lane,
  extra: TripMember | null,
  destinationMandiId: string,
  transportType: TransportType,
): TripEconomics {
  const vc = classOf(lane.vehicleId)
  const vehicle = vehicleFor(lane.vehicleId)
  const members = [...(trip?.members ?? []), ...(extra ? [extra] : [])]
  const destinationId = trip?.mandiId ?? destinationMandiId
  const draft: Trip = {
    id: trip?.id ?? 'hypothetical',
    laneId: lane.id,
    vehicleId: lane.vehicleId,
    transporterId: lane.transporterId,
    mandiId: destinationId,
    transportType: trip?.transportType ?? transportType,
    capacityKg: trip?.capacityKg ?? vehicle?.capacityKg ?? vc.capacityKg,
    departBy: departByFor(members) ?? trip?.departBy ?? now(),
    route: collectingRoute(
      members.map((m) => m.pickup),
      mandiPlace(destinationId),
      vc.fuelKmPerLitre,
    ),
    members,
    status: 'loading',
    events: [],
    createdAt: trip?.createdAt ?? now(),
  }
  return tripEconomics(draft, vc)
}

function memberFrom(request: TransportRequest): TripMember {
  return {
    requestId: request.id,
    lotId: request.lotId,
    farmerId: request.farmerId,
    farmerName: request.farmerName,
    cropId: request.cropId,
    weightKg: request.weightKg,
    pickup: request.pickup,
    distanceKm: request.distanceKm,
    price: request.price,
    windowEnd: request.windowEnd,
    joinedAt: now(),
  }
}

export interface PriceOptions {
  distanceKm: number
  dedicated: number
  pool: number
  crossoverKg: Kilograms
  cheaperOnPrice: TransportType
  priceGap: number
  ratePerKgKm: number
}

export interface PublishInput {
  lotId: string
  destinationMandiId: string
  transportType: TransportType
  /** How many days the farmer will wait. Pool needs some; dedicated needs none. */
  windowDays: number
}

export interface CreateLaneInput {
  transporterId: string
  vehicleId: string
  base: Place
  destinationMandiId: string
  collectionRadiusKm: number
}

export const transportService = {
  // ------------------------------------------------------------ pricing

  /**
   * Both prices for a lot on a route, which is what the farmer chooses between.
   * Neither is an estimate: these are the prices that will be charged.
   */
  async priceOptions(lotId: string, destinationMandiId: string): Promise<PriceOptions> {
    const lot = getWorld().lots.find((l) => l.id === lotId)
    if (!lot) throw new Error('Lot not found')
    const distanceKm = roadDistanceKm(lot.pickup, mandiPlace(destinationMandiId))
    const pricing = priceTransport(lot.weightKg, distanceKm)
    return respond(
      {
        distanceKm,
        dedicated: pricing.dedicated.price,
        pool: pricing.pool.price,
        crossoverKg: pricing.crossoverKg,
        cheaperOnPrice: pricing.cheaperOnPrice,
        priceGap: pricing.priceGap,
        ratePerKgKm: pricing.pool.ratePerKgKm,
      },
      60,
    )
  },

  /** Mandi ids some transporter runs an active lane to. */
  async servedMandiIds(): Promise<string[]> {
    return respond(
      [...new Set(getWorld().lanes.filter((l) => l.active).map((l) => l.destinationMandiId))],
      40,
    )
  },

  /**
   * Rates actually realised on delivered trips, shown beside the published
   * rate and never blended into it (docs/adr/0007).
   */
  async observedPoolRate() {
    const samples = getWorld()
      .trips.filter((t) => t.status === 'delivered' && t.transportType === 'pool')
      .flatMap((t) =>
        t.members.map((m) => ({ revenue: m.price, kgKm: m.weightKg * m.distanceKm })),
      )
    return respond(observedRate(samples), 40)
  },

  // ------------------------------------------------------------ farmer

  async rankMandisFor(
    lotId: string,
    options: { transportType: TransportType; windowDays: number; dispatchHour?: number },
  ): Promise<CandidateMandi[]> {
    const lot = getWorld().lots.find((l) => l.id === lotId)
    if (!lot) return respond([])
    const crop = CROP_BY_ID.get(lot.cropId)
    if (!crop) return respond([])
    const served = new Set(
      getWorld().lanes.filter((l) => l.active).map((l) => l.destinationMandiId),
    )
    return respond(
      rankMandis({
        lot,
        crop,
        dispatchHour: options.dispatchHour ?? 6,
        transportType: options.transportType,
        waitDays: options.transportType === 'pool' ? options.windowDays : DEDICATED_WAIT_DAYS,
        servedMandiIds: served,
      }),
    )
  },

  /** Both rankings at once. The best mandi is not always the same under each. */
  async compareMandis(
    lotId: string,
    options: { windowDays: number; dispatchHour?: number },
  ): Promise<TypedRanking> {
    const lot = getWorld().lots.find((l) => l.id === lotId)
    const crop = lot ? CROP_BY_ID.get(lot.cropId) : undefined
    if (!lot || !crop) return respond({ dedicated: [], pool: [] })
    const served = new Set(
      getWorld().lanes.filter((l) => l.active).map((l) => l.destinationMandiId),
    )
    return respond(
      rankBothTypes({
        lot,
        crop,
        dispatchHour: options.dispatchHour ?? 6,
        dedicatedWaitDays: DEDICATED_WAIT_DAYS,
        poolWaitDays: options.windowDays,
        servedMandiIds: served,
      }),
    )
  },

  async publishRequest(input: PublishInput): Promise<TransportRequest> {
    const world = getWorld()
    const lot = world.lots.find((l) => l.id === input.lotId)
    if (!lot) throw new Error('Lot not found')
    if (world.requests.some((r) => r.lotId === lot.id && r.status === 'open')) {
      throw new Error('This lot is already published')
    }
    if (lot.status === 'booked' || lot.status === 'in-transit' || lot.status === 'delivered') {
      throw new Error('This lot is already on its way')
    }
    const farmer = world.accounts.find((a) => a.id === lot.farmerId)
    const windowDays = Math.max(
      input.transportType === 'pool' ? 1 : 0,
      Math.round(input.windowDays),
    )
    const distanceKm = roadDistanceKm(lot.pickup, mandiPlace(input.destinationMandiId))
    const price = priceFor(input.transportType, lot.weightKg, distanceKm)
    const windowStart = now()

    return mutate((draft) => {
      const request: TransportRequest = {
        id: id('req'),
        lotId: lot.id,
        farmerId: lot.farmerId,
        farmerName: farmer?.name ?? 'Farmer',
        cropId: lot.cropId,
        weightKg: lot.weightKg,
        pickup: lot.pickup,
        destinationMandiId: input.destinationMandiId,
        transportType: input.transportType,
        distanceKm,
        price,
        windowStart,
        windowEnd: addDays(windowStart, windowDays),
        status: 'open',
        createdAt: windowStart,
      }
      draft.requests.unshift(request)
      const target = draft.lots.find((l) => l.id === lot.id)
      if (target) target.status = 'seeking-transport'
      return request
    })
  },

  async requestsOf(farmerId: string): Promise<TransportRequest[]> {
    settleDue()
    return respond(
      getWorld()
        .requests.filter((r) => r.farmerId === farmerId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    )
  },

  /**
   * A farmer pulling out. Free while the vehicle is still loading and the
   * deadline is more than FREE_CANCELLATION_HOURS away; refused afterwards,
   * because by then the transporter has planned a route around this lot.
   */
  async cancelRequest(requestId: string): Promise<void> {
    mutate((draft) => {
      const request = draft.requests.find((r) => r.id === requestId)
      if (!request) throw new Error('Request not found')

      if (request.status === 'accepted' && request.tripId) {
        const trip = draft.trips.find((t) => t.id === request.tripId)
        if (!trip || trip.status !== 'loading') {
          throw new Error('This lot is already on its way')
        }
        if (daysUntil(trip.departBy) * 24 < FREE_CANCELLATION_HOURS) {
          throw new Error(
            `Too late to cancel without penalty - the vehicle leaves within ${FREE_CANCELLATION_HOURS} hours`,
          )
        }
        trip.members = trip.members.filter((m) => m.requestId !== request.id)
        if (trip.members.length) {
          rebuildRoute(trip)
        } else {
          draft.trips = draft.trips.filter((t) => t.id !== trip.id)
        }
      }

      request.status = 'cancelled'
      const lot = draft.lots.find((l) => l.id === request.lotId)
      if (lot) lot.status = 'planned'
    })
    return respond(undefined, 80)
  },

  async tripsOfFarmer(farmerId: string): Promise<Trip[]> {
    settleDue()
    return respond(
      getWorld()
        .trips.filter((t) => t.members.some((m) => m.farmerId === farmerId))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    )
  },

  /**
   * What the farmer actually got. Optional, and skipping it costs nothing - but
   * it is the only thing that can check a recommendation against reality
   * (docs/adr/0008).
   */
  async recordActuals(
    tripId: string,
    lotId: string,
    actuals: { pricePerKg?: number; weightKg?: number },
  ): Promise<void> {
    mutate((draft) => {
      const trip = draft.trips.find((t) => t.id === tripId)
      const member = trip?.members.find((m) => m.lotId === lotId)
      if (!member) throw new Error('Not on this trip')
      if (actuals.pricePerKg !== undefined) member.actualPricePerKg = actuals.pricePerKg
      if (actuals.weightKg !== undefined) member.actualWeightKg = actuals.weightKg
    })
    return respond(undefined, 80)
  },

  // ------------------------------------------------------------ transporter

  async lanesOf(transporterId: string): Promise<Lane[]> {
    return respond(getWorld().lanes.filter((l) => l.transporterId === transporterId))
  },

  async createLane(input: CreateLaneInput): Promise<Lane> {
    if (!input.vehicleId) throw new Error('Choose a vehicle')
    if (!input.destinationMandiId) throw new Error('Choose a destination mandi')
    if (!(input.collectionRadiusKm > 0)) throw new Error('Set how far you will collect from')

    return mutate((draft) => {
      const lane: Lane = {
        id: id('lane'),
        transporterId: input.transporterId,
        vehicleId: input.vehicleId,
        base: input.base,
        destinationMandiId: input.destinationMandiId,
        collectionRadiusKm: Math.round(input.collectionRadiusKm),
        active: true,
        createdAt: now(),
      }
      draft.lanes.unshift(lane)
      return lane
    })
  },

  async setLaneActive(laneId: string, active: boolean): Promise<void> {
    mutate((draft) => {
      const lane = draft.lanes.find((l) => l.id === laneId)
      if (lane) lane.active = active
    })
    return respond(undefined, 60)
  },

  async deleteLane(laneId: string): Promise<void> {
    mutate((draft) => {
      const loading = draft.trips.some((t) => t.laneId === laneId && t.status === 'loading')
      if (loading) throw new Error('This lane has a vehicle loading. Send it off first.')
      draft.lanes = draft.lanes.filter((l) => l.id !== laneId)
    })
    return respond(undefined, 60)
  },

  /**
   * Every open request this transporter could take, with the arithmetic they
   * need to decide.
   *
   * A pool request must be going where the lane goes - pooling is several
   * farmers heading for the same place. A dedicated request need not: the
   * farmer is buying the vehicle, so it goes where they say, and only the
   * collection radius applies (docs/adr/0006).
   */
  async matchesFor(transporterId: string): Promise<LaneMatch[]> {
    settleDue()
    const world = getWorld()
    const lanes = world.lanes.filter((l) => l.transporterId === transporterId && l.active)
    const nowIso = now()
    const matches: LaneMatch[] = []

    for (const lane of lanes) {
      const trip = loadingTripOf(lane.id)
      const vehicle = vehicleFor(lane.vehicleId)
      const capacity = trip?.capacityKg ?? vehicle?.capacityKg ?? classOf(lane.vehicleId).capacityKg
      const free = trip ? remainingKg(trip) : capacity

      for (const request of world.requests) {
        if (request.status !== 'open') continue
        if (request.windowEnd <= nowIso) continue
        if (request.weightKg > free) continue
        if (request.transportType === 'pool' && request.destinationMandiId !== lane.destinationMandiId) {
          continue
        }
        // A dedicated hire takes the whole vehicle, so it cannot join a trip
        // that is already loading for somebody else.
        if (request.transportType === 'dedicated' && trip) continue
        // A pool trip is going one place; a pool request for elsewhere cannot
        // board it even on a lane that serves both.
        if (trip && trip.mandiId !== request.destinationMandiId) continue

        const distance = distanceFromBaseKm(lane.base, request.pickup)
        if (distance > lane.collectionRadiusKm) continue

        const member = memberFrom(request)
        const before = trip ? tripEconomics(trip, classOf(lane.vehicleId)) : null
        const after = hypotheticalEconomics(
          trip,
          lane,
          member,
          request.destinationMandiId,
          request.transportType,
        )
        const tightens =
          trip && request.windowEnd < trip.departBy ? request.windowEnd : undefined

        // Can this ever pay on this vehicle? An empty pooled trip is viable -
        // more lots fix it, and waiting for them is the job. A dedicated hire
        // priced for a smaller class is not: the price is fixed below what this
        // vehicle costs to run, and no amount of patience changes that.
        let viable = true
        let unviableReason: string | undefined
        if (request.transportType === 'dedicated') {
          if (after.margin < 0) {
            viable = false
            unviableReason = `Priced for a ${classFor(request.weightKg).label.toLowerCase()}. Your ${
              vehicle?.label.toLowerCase() ?? 'vehicle'
            } costs ${Math.round(after.cost)} to run it, and the fare is fixed at ${Math.round(after.revenue)}.`
          }
        } else if (after.breakEvenKg > after.capacityKg) {
          viable = false
          unviableReason =
            'Even a full vehicle would not cover this route on the published rate.'
        }

        matches.push({
          request,
          lane,
          distanceFromBaseKm: distance,
          before,
          after,
          tightensDepartureTo: tightens,
          viable,
          unviableReason,
        })
      }
    }

    matches.sort((a, b) => b.request.createdAt.localeCompare(a.request.createdAt))
    return respond(matches)
  },

  /**
   * Accepting. The price is already fixed, so this settles everything: the lot
   * is on the vehicle and capacity is reserved from this moment.
   */
  async acceptRequest(laneId: string, requestId: string): Promise<Trip> {
    return mutate((draft) => {
      const lane = draft.lanes.find((l) => l.id === laneId)
      if (!lane || !lane.active) throw new Error('Lane not found')
      const request = draft.requests.find((r) => r.id === requestId)
      if (!request) throw new Error('Request not found')
      // Two transporters cannot both take it. In one browser this cannot race,
      // but the boundary has to reject the loser so the server swap is clean.
      if (request.status !== 'open') throw new Error('Another transporter has taken this one')

      const vehicle = draft.vehicles.find((v) => v.id === lane.vehicleId)
      const vc = vehicleClass(vehicle?.kind ?? 'mini-truck')
      const capacity = vehicle?.capacityKg ?? vc.capacityKg
      const member = memberFrom(request)

      let trip = draft.trips.find((t) => t.laneId === lane.id && t.status === 'loading')

      if (trip && request.transportType === 'dedicated') {
        throw new Error('This vehicle is already loading a pooled trip')
      }
      if (trip && trip.mandiId !== request.destinationMandiId) {
        throw new Error('This vehicle is loading for a different mandi')
      }
      if (trip && trip.transportType !== request.transportType) {
        throw new Error('This vehicle is loading a different kind of trip')
      }
      if (trip && member.weightKg > capacity - loadedKg(trip)) {
        throw new Error('Not enough room left on this vehicle')
      }
      if (!trip && member.weightKg > capacity) {
        throw new Error('This lot will not fit on this vehicle')
      }

      if (!trip) {
        trip = {
          id: id('trip'),
          laneId: lane.id,
          vehicleId: lane.vehicleId,
          transporterId: lane.transporterId,
          mandiId: request.destinationMandiId,
          transportType: request.transportType,
          capacityKg: capacity,
          departBy: request.windowEnd,
          route: collectingRoute([], mandiPlace(request.destinationMandiId), vc.fuelKmPerLitre),
          members: [],
          status: 'loading',
          events: [{ at: now(), label: 'Vehicle assigned and loading', done: true }],
          createdAt: now(),
        }
        draft.trips.unshift(trip)
      }

      trip.members.push(member)
      trip.events.push({
        at: now(),
        label: `${member.farmerName} accepted onto this trip`,
        done: true,
      })
      rebuildRoute(trip)

      request.status = 'accepted'
      request.tripId = trip.id
      const lot = draft.lots.find((l) => l.id === request.lotId)
      if (lot) lot.status = 'booked'

      return trip
    })
  },

  async tripsOfTransporter(transporterId: string): Promise<Trip[]> {
    settleDue()
    return respond(
      getWorld()
        .trips.filter((t) => t.transporterId === transporterId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    )
  },

  async trip(tripId: string): Promise<Trip | null> {
    settleDue()
    return respond(getWorld().trips.find((t) => t.id === tripId) ?? null, 60)
  },

  async economicsOf(tripId: string): Promise<TripEconomics | null> {
    const trip = getWorld().trips.find((t) => t.id === tripId)
    if (!trip) return respond(null, 40)
    return respond(tripEconomics(trip, classOf(trip.vehicleId)), 40)
  },

  /** Leaving early, because the vehicle is full and there is no reason to wait. */
  async departNow(tripId: string): Promise<void> {
    mutate((draft) => {
      const trip = draft.trips.find((t) => t.id === tripId)
      if (!trip || trip.status !== 'loading') throw new Error('This trip has already left')
      if (!trip.members.length) throw new Error('Nothing loaded yet')
      trip.status = 'departed'
      trip.departedAt = now()
      trip.events.push({ at: now(), label: 'Departed early - vehicle loaded', done: true })
      for (const member of trip.members) {
        const lot = draft.lots.find((l) => l.id === member.lotId)
        if (lot) lot.status = 'in-transit'
      }
    })
    return respond(undefined, 80)
  },

  async advance(tripId: string): Promise<void> {
    mutate((draft) => {
      const trip = draft.trips.find((t) => t.id === tripId)
      if (!trip) throw new Error('Trip not found')

      if (trip.status === 'loading') {
        trip.status = 'departed'
        trip.departedAt = now()
        trip.events.push({ at: now(), label: 'Departed', done: true })
        for (const m of trip.members) {
          const lot = draft.lots.find((l) => l.id === m.lotId)
          if (lot) lot.status = 'in-transit'
        }
        return
      }
      if (trip.status === 'departed') {
        trip.status = 'in-transit'
        trip.events.push({ at: now(), label: 'All lots collected, running to mandi', done: true })
        return
      }
      if (trip.status === 'in-transit') {
        trip.status = 'delivered'
        trip.events.push({ at: now(), label: 'Delivered at the mandi', done: true })
        for (const m of trip.members) {
          const lot = draft.lots.find((l) => l.id === m.lotId)
          if (lot) lot.status = 'delivered'
        }
        const transporter = draft.accounts.find((a) => a.id === trip.transporterId)
        if (transporter) {
          transporter.completedTrips += 1
          // Verification is earned from completed trips, never granted.
          if (transporter.completedTrips >= 3) transporter.verified = true
        }
      }
    })
    return respond(undefined, 80)
  },

  // ------------------------------------------------------------ shared

  /** Open requests nobody has taken yet, for the empty-state prompts. */
  async openRequests(): Promise<TransportRequest[]> {
    settleDue()
    return respond(
      getWorld()
        .requests.filter((r) => r.status === 'open')
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    )
  },

  /** Days the demo clock is ahead, so the interface can say so out loud. */
  async clockNow(): Promise<string> {
    return respond(currentDate().toISOString(), 20)
  },
}
