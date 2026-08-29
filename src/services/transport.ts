import type {
  CandidateMandi,
  HarvestLot,
  JoinRequest,
  NearbyTrip,
  Quote,
  TransportRequest,
  Trip,
  TripMember,
} from '@/types/domain'
import { accountsById, getWorld, id, mutate, now, respond } from './db'
import { cropById } from '@/data/crops'
import { MANDI_BY_ID } from '@/data/geography'
import { classFor, hireCost, vehicleClass } from '@/data/vehicles'
import { optimiseRoute } from '@/engine/geo'
import { rankMandis } from '@/engine/recommend'
import {
  JOIN_CORRIDOR_KM,
  joinEconomics,
  leadMember,
  nearestApproachKm,
  remainingKg,
  shareFor,
  withExtraPickup,
} from '@/engine/trip'

function tripEvents(): Trip['events'] {
  return [
    { at: now(), label: 'Booking confirmed', done: true },
    { at: '', label: 'Vehicle on the way', done: false },
    { at: '', label: 'Lots collected', done: false },
    { at: '', label: 'In transit', done: false },
    { at: '', label: 'Delivered', done: false },
  ]
}

export const transportService = {
  /**
   * The mandi ranking for a lot. Before anyone has quoted, transport is
   * estimated from a published hire rate and the result says so.
   */
  async rankMandisFor(
    lot: Pick<HarvestLot, 'weightKg' | 'pickup' | 'cropId'>,
    dispatchHour = 6,
    agreedPrice?: number,
  ): Promise<CandidateMandi[]> {
    return respond(
      rankMandis({ lot, crop: cropById(lot.cropId), dispatchHour, agreedPrice }),
      320,
    )
  },

  // ------------------------------------------------------------- requests

  /** A farmer publishes a lot for transporters to quote on. */
  async publishRequest(input: {
    lot: HarvestLot
    destinationMandiId: string
    windowStart: string
    windowEnd: string
  }): Promise<TransportRequest> {
    const existing = getWorld().requests.find(
      (r) => r.lotId === input.lot.id && r.status === 'open',
    )
    if (existing) throw new Error('This lot is already looking for transport')

    return mutate((draft) => {
      const request: TransportRequest = {
        id: id('req'),
        lotId: input.lot.id,
        farmerId: input.lot.farmerId,
        cropId: input.lot.cropId,
        weightKg: input.lot.weightKg,
        pickup: input.lot.pickup,
        destinationMandiId: input.destinationMandiId,
        windowStart: input.windowStart,
        windowEnd: input.windowEnd,
        status: 'open',
        createdAt: now(),
      }
      draft.requests.push(request)
      const lot = draft.lots.find((l) => l.id === input.lot.id)
      if (lot) lot.status = 'seeking-transport'
      return request
    })
  },

  async openRequests(): Promise<TransportRequest[]> {
    return respond(getWorld().requests.filter((r) => r.status === 'open'))
  },

  async requestsOf(farmerId: string): Promise<TransportRequest[]> {
    return respond(getWorld().requests.filter((r) => r.farmerId === farmerId))
  },

  async cancelRequest(requestId: string): Promise<void> {
    mutate((draft) => {
      const request = draft.requests.find((r) => r.id === requestId)
      if (!request) return
      request.status = 'cancelled'
      const lot = draft.lots.find((l) => l.id === request.lotId)
      if (lot) lot.status = 'planned'
    })
    return respond(undefined, 80)
  },

  /** What a request would cost at the published hire rate, as a starting point. */
  referencePrice(request: TransportRequest): number {
    const mandi = MANDI_BY_ID.get(request.destinationMandiId)
    if (!mandi) return 0
    const vc = classFor(request.weightKg)
    const route = optimiseRoute(request.pickup, [], mandi.place, vc.fuelKmPerLitre)
    return Math.round(hireCost(vc, route.distanceKm))
  },

  // ------------------------------------------------------------- quotes

  /** A transporter names a price. The farmer decides. */
  async quote(input: {
    requestId: string
    transporterId: string
    vehicleId: string
    price: number
    note: string
  }): Promise<Quote> {
    if (!(input.price > 0)) throw new Error('Enter a price')
    const world = getWorld()
    const request = world.requests.find((r) => r.id === input.requestId)
    if (!request || request.status !== 'open') throw new Error('That request is no longer open')
    const vehicle = world.vehicles.find((v) => v.id === input.vehicleId)
    if (!vehicle) throw new Error('Register a vehicle before quoting')
    if (vehicle.capacityKg < request.weightKg) {
      throw new Error('That lot is heavier than the vehicle you selected')
    }
    if (world.quotes.some((q) => q.requestId === input.requestId && q.transporterId === input.transporterId && q.status === 'pending')) {
      throw new Error('You have already quoted on this request')
    }

    return mutate((draft) => {
      const quote: Quote = {
        id: id('quote'),
        requestId: input.requestId,
        transporterId: input.transporterId,
        vehicleId: input.vehicleId,
        price: Math.round(input.price),
        note: input.note.trim(),
        status: 'pending',
        createdAt: now(),
      }
      draft.quotes.push(quote)
      return quote
    })
  },

  async quotesFor(requestId: string): Promise<Quote[]> {
    return respond(
      getWorld().quotes.filter((q) => q.requestId === requestId).sort((a, b) => a.price - b.price),
    )
  },

  async quotesBy(transporterId: string): Promise<Quote[]> {
    return respond(getWorld().quotes.filter((q) => q.transporterId === transporterId))
  },

  /**
   * The farmer accepts a price. This is the moment a Trip exists - and the
   * moment its spare capacity becomes visible to every other farmer near the
   * route.
   */
  async acceptQuote(quoteId: string): Promise<Trip> {
    const world = getWorld()
    const quote = world.quotes.find((q) => q.id === quoteId)
    if (!quote) throw new Error('That quote no longer exists')
    const request = world.requests.find((r) => r.id === quote.requestId)
    if (!request || request.status !== 'open') throw new Error('That request is no longer open')
    const vehicle = world.vehicles.find((v) => v.id === quote.vehicleId)
    const mandi = MANDI_BY_ID.get(request.destinationMandiId)
    const farmer = world.accounts.find((a) => a.id === request.farmerId)
    if (!vehicle || !mandi || !farmer) throw new Error('Missing vehicle, mandi or farmer')

    const vc = vehicleClass(vehicle.kind)
    const route = optimiseRoute(request.pickup, [], mandi.place, vc.fuelKmPerLitre)

    return mutate((draft) => {
      const member: TripMember = {
        lotId: request.lotId,
        farmerId: request.farmerId,
        farmerName: farmer.name,
        cropId: request.cropId,
        weightKg: request.weightKg,
        pickup: request.pickup,
        cost: quote.price,
        costAlone: quote.price,
        detourKm: 0,
        isLead: true,
        joinedAt: now(),
      }

      const trip: Trip = {
        id: id('trip'),
        vehicleId: vehicle.id,
        transporterId: quote.transporterId,
        mandiId: mandi.id,
        capacityKg: vehicle.capacityKg,
        agreedPrice: quote.price,
        baseDistanceKm: route.distanceKm,
        route,
        members: [member],
        status: 'booked',
        events: tripEvents(),
        createdAt: now(),
      }
      draft.trips.push(trip)

      const storedRequest = draft.requests.find((r) => r.id === request.id)
      if (storedRequest) storedRequest.status = 'booked'
      const storedQuote = draft.quotes.find((q) => q.id === quoteId)
      if (storedQuote) storedQuote.status = 'accepted'
      for (const other of draft.quotes) {
        if (other.requestId === request.id && other.id !== quoteId) other.status = 'declined'
      }
      const lot = draft.lots.find((l) => l.id === request.lotId)
      if (lot) lot.status = 'booked'

      return trip
    })
  },

  async declineQuote(quoteId: string): Promise<void> {
    mutate((draft) => {
      const quote = draft.quotes.find((q) => q.id === quoteId)
      if (quote) quote.status = 'declined'
    })
    return respond(undefined, 80)
  },

  // ------------------------------------------------------------- trips

  async trips(): Promise<Trip[]> {
    return respond(getWorld().trips)
  },

  async trip(tripId: string): Promise<Trip | null> {
    return respond(getWorld().trips.find((t) => t.id === tripId) ?? null, 60)
  },

  async tripsOfFarmer(farmerId: string): Promise<Trip[]> {
    return respond(getWorld().trips.filter((t) => t.members.some((m) => m.farmerId === farmerId)))
  },

  async tripsOfTransporter(transporterId: string): Promise<Trip[]> {
    return respond(getWorld().trips.filter((t) => t.transporterId === transporterId))
  },

  /**
   * Trucks with room on them, already going somewhere, whose route passes near
   * a farmer. This is the feature: you do not need to find three neighbours and
   * organise a truck - you need to spot the truck that is already going.
   */
  async tripsNear(
    place: { lat: number; lng: number },
    weightKg: number,
    excludeFarmerId?: string,
  ): Promise<NearbyTrip[]> {
    const world = getWorld()
    const accounts = accountsById()

    const results = world.trips.flatMap((trip) => {
      if (trip.status === 'delivered' || trip.status === 'in-transit') return []
      if (excludeFarmerId && trip.members.some((m) => m.farmerId === excludeFarmerId)) return []

      const spare = remainingKg(trip)
      if (spare < weightKg) return []

      const approach = nearestApproachKm(trip, place)
      if (approach > JOIN_CORRIDOR_KM) return []

      const vehicle = world.vehicles.find((v) => v.id === trip.vehicleId)
      const transporter = accounts.get(trip.transporterId)
      const mandi = MANDI_BY_ID.get(trip.mandiId)
      const lead = leadMember(trip)
      if (!vehicle || !transporter || !mandi || !lead) return []

      const vc = vehicleClass(vehicle.kind)
      const { detourKm } = withExtraPickup(
        trip,
        { ...place, name: 'Your pickup', district: mandi.district },
        mandi.place,
        vc.fuelKmPerLitre,
      )

      const soloClass = classFor(weightKg)
      const soloRoute = optimiseRoute(
        { ...place, name: 'Your pickup', district: mandi.district },
        [],
        mandi.place,
        soloClass.fuelKmPerLitre,
      )
      const economics = joinEconomics(
        trip,
        weightKg,
        detourKm,
        vc.ratePerKm,
        hireCost(soloClass, soloRoute.distanceKm),
      )

      // Never offer a share that costs more than hiring your own vehicle. A
      // detour long enough to wipe out the saving is not a deal.
      if (!economics.worthwhile) return []

      const nearby: NearbyTrip = {
        trip,
        vehicle,
        transporter,
        mandi,
        leadFarmer: lead.farmerName,
        remainingKg: spare,
        detourKm,
        nearestApproachKm: approach,
        estimatedShare: economics.joinerShare,
        soloCost: economics.joinerAlone,
        detourCharge: economics.joinerDetourCharge,
        savingForOthers: economics.savingForOthers,
      }
      return [nearby]
    })

    return respond(
      results.sort((a, b) => a.estimatedShare - b.estimatedShare),
      280,
    )
  },

  /** The arithmetic a farmer sees before asking to join, and the trip sees after. */
  economicsOfJoining(
    trip: Trip,
    weightKg: number,
    detourKm: number,
    vehicleRatePerKm: number,
    soloCost: number,
  ) {
    return joinEconomics(trip, weightKg, detourKm, vehicleRatePerKm, soloCost)
  },

  // ------------------------------------------------------------- joining

  async requestJoin(input: {
    tripId: string
    lot: HarvestLot
    message: string
  }): Promise<JoinRequest> {
    const world = getWorld()
    const trip = world.trips.find((t) => t.id === input.tripId)
    if (!trip) throw new Error('That trip no longer exists')
    if (remainingKg(trip) < input.lot.weightKg) throw new Error('That truck no longer has room')
    if (
      world.joinRequests.some(
        (j) => j.tripId === trip.id && j.lotId === input.lot.id && j.status === 'pending',
      )
    ) {
      throw new Error('You have already asked to join this trip')
    }

    const vehicle = world.vehicles.find((v) => v.id === trip.vehicleId)
    const mandi = MANDI_BY_ID.get(trip.mandiId)
    const farmer = world.accounts.find((a) => a.id === input.lot.farmerId)
    if (!vehicle || !mandi || !farmer) throw new Error('Missing vehicle, mandi or farmer')

    const { detourKm } = withExtraPickup(
      trip,
      input.lot.pickup,
      mandi.place,
      vehicleClass(vehicle.kind).fuelKmPerLitre,
    )

    return mutate((draft) => {
      const join: JoinRequest = {
        id: id('join'),
        tripId: trip.id,
        lotId: input.lot.id,
        farmerId: input.lot.farmerId,
        farmerName: farmer.name,
        weightKg: input.lot.weightKg,
        pickup: input.lot.pickup,
        detourKm,
        message: input.message.trim(),
        transporterApproved: null,
        leadFarmerApproved: null,
        status: 'pending',
        createdAt: now(),
      }
      draft.joinRequests.push(join)
      const lot = draft.lots.find((l) => l.id === input.lot.id)
      if (lot) lot.status = 'seeking-transport'
      return join
    })
  },

  async joinRequestsForTrip(tripId: string): Promise<JoinRequest[]> {
    return respond(getWorld().joinRequests.filter((j) => j.tripId === tripId))
  },

  /** Everything waiting on this account's decision, in either of its two roles. */
  async joinRequestsAwaiting(accountId: string): Promise<JoinRequest[]> {
    const world = getWorld()
    return respond(
      world.joinRequests.filter((j) => {
        if (j.status !== 'pending') return false
        const trip = world.trips.find((t) => t.id === j.tripId)
        if (!trip) return false
        const isTransporter = trip.transporterId === accountId && j.transporterApproved === null
        const lead = leadMember(trip)
        const isLead = lead?.farmerId === accountId && j.leadFarmerApproved === null
        return isTransporter || isLead
      }),
    )
  },

  async joinRequestsBy(farmerId: string): Promise<JoinRequest[]> {
    return respond(getWorld().joinRequests.filter((j) => j.farmerId === farmerId))
  },

  /**
   * Both sides have to agree: the transporter owns the capacity, the lead
   * farmer owns the trip and the detour comes out of their day. When the second
   * approval lands, the lot goes on and the bill is re-split by weight.
   */
  async approveJoin(joinId: string, as: 'transporter' | 'lead'): Promise<JoinRequest> {
    return mutate((draft) => {
      const join = draft.joinRequests.find((j) => j.id === joinId)
      if (!join) throw new Error('That request no longer exists')
      if (join.status !== 'pending') throw new Error('That request has already been settled')

      const trip = draft.trips.find((t) => t.id === join.tripId)
      if (!trip) throw new Error('That trip no longer exists')

      if (as === 'transporter') join.transporterApproved = true
      else join.leadFarmerApproved = true

      if (join.transporterApproved && join.leadFarmerApproved) {
        if (remainingKg(trip) < join.weightKg) throw new Error('The truck filled up in the meantime')

        const vehicle = draft.vehicles.find((v) => v.id === trip.vehicleId)
        const mandi = MANDI_BY_ID.get(trip.mandiId)
        if (!vehicle || !mandi) throw new Error('Missing vehicle or mandi')

        const vc = vehicleClass(vehicle.kind)
        const { route } = withExtraPickup(trip, join.pickup, mandi.place, vc.fuelKmPerLitre)

        const lot = draft.lots.find((l) => l.id === join.lotId)
        const soloClass = classFor(join.weightKg)
        const soloRoute = optimiseRoute(join.pickup, [], mandi.place, soloClass.fuelKmPerLitre)

        trip.members.push({
          lotId: join.lotId,
          farmerId: join.farmerId,
          farmerName: join.farmerName,
          cropId: lot?.cropId ?? trip.members[0].cropId,
          weightKg: join.weightKg,
          pickup: join.pickup,
          cost: 0,
          costAlone: Math.round(hireCost(soloClass, soloRoute.distanceKm)),
          detourKm: join.detourKm,
          isLead: false,
          joinedAt: now(),
        })

        trip.route = route

        // The agreed price is re-split by weight across everyone now on board,
        // and each member additionally pays for the detour they personally
        // caused. Both halves matter: the joiner covers the extra kilometres,
        // and the farmers already on the truck see their own share fall.
        const shares = shareFor(trip.members, trip.agreedPrice, vc.ratePerKm)
        trip.members.forEach((m, i) => {
          m.cost = Math.round(shares[i])
        })

        if (lot) lot.status = 'booked'
        join.status = 'accepted'

        for (const other of draft.joinRequests) {
          if (other.lotId === join.lotId && other.id !== join.id && other.status === 'pending') {
            other.status = 'declined'
          }
        }
      }

      return join
    })
  },

  async declineJoin(joinId: string, as: 'transporter' | 'lead'): Promise<void> {
    mutate((draft) => {
      const join = draft.joinRequests.find((j) => j.id === joinId)
      if (!join) return
      if (as === 'transporter') join.transporterApproved = false
      else join.leadFarmerApproved = false
      join.status = 'declined'
      const lot = draft.lots.find((l) => l.id === join.lotId)
      if (lot && lot.status === 'seeking-transport') lot.status = 'planned'
    })
    return respond(undefined, 80)
  },

  // ------------------------------------------------------------- progress

  async advance(tripId: string): Promise<Trip | null> {
    mutate((draft) => {
      const trip = draft.trips.find((t) => t.id === tripId)
      if (!trip) return
      const next = trip.events.findIndex((e) => !e.done)
      if (next === -1) return
      trip.events[next] = { ...trip.events[next], at: now(), done: true }

      const done = trip.events.filter((e) => e.done).length
      trip.status =
        done >= trip.events.length
          ? 'delivered'
          : done >= 4
            ? 'in-transit'
            : done >= 2
              ? 'pickup'
              : 'booked'

      for (const member of trip.members) {
        const lot = draft.lots.find((l) => l.id === member.lotId)
        if (lot) lot.status = trip.status === 'delivered' ? 'delivered' : 'in-transit'
      }

      if (trip.status === 'delivered') {
        const transporter = draft.accounts.find((a) => a.id === trip.transporterId)
        if (transporter) {
          transporter.completedTrips += 1
          // Verification is earned on this platform, not handed out at signup.
          if (transporter.completedTrips >= 3) transporter.verified = true
        }
        for (const member of trip.members) {
          const farmer = draft.accounts.find((a) => a.id === member.farmerId)
          if (farmer) farmer.completedTrips += 1
        }
      }
    })
    return respond(getWorld().trips.find((t) => t.id === tripId) ?? null, 100)
  },
}
