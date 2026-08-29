import type {
  CandidateMandi,
  HarvestLot,
  ReturnLoad,
  ScoredVehicle,
  TransportRequest,
  Trip,
} from '@/types/domain'
import { getState, mutate, respond, world } from './db'
import { cropById } from '@/data/crops'
import { rankMandis, estimateVehicleCost, scoreVehicle } from '@/engine/recommend'
import { optimiseRoute, roadDistanceKm } from '@/engine/geo'
import { MANDI_BY_ID } from '@/data/geography'

function requestFor(lot: HarvestLot, dispatchHour: number): TransportRequest {
  const start = new Date(lot.harvestOn)
  start.setHours(dispatchHour, 0, 0, 0)
  const end = new Date(start)
  end.setHours(dispatchHour + 4)
  return {
    id: `request-for-${lot.id}`,
    lotId: lot.id,
    farmerId: lot.farmerId,
    cropId: lot.cropId,
    weightKg: lot.weightKg,
    pickup: lot.pickup,
    windowStart: start.toISOString(),
    windowEnd: end.toISOString(),
    status: 'open',
  }
}

export const transportService = {
  /**
   * The full chain for one lot: for every candidate mandi, its own aggregation,
   * route and spoilage, ranked by Net Realization. See docs/adr/0001.
   */
  async planFor(lot: HarvestLot, dispatchHour = 6): Promise<CandidateMandi[]> {
    const crop = cropById(lot.cropId)
    const candidates = rankMandis({
      lot,
      crop,
      request: requestFor(lot, dispatchHour),
      pool: world.pool,
      vehicles: world.vehicles,
      partiesById: world.parties,
      dispatchHour,
    })
    return respond(candidates, 420)
  },

  /** Every vehicle that could take this lot to this mandi, scored. */
  async vehiclesFor(lot: HarvestLot, mandiId: string): Promise<ScoredVehicle[]> {
    const mandi = MANDI_BY_ID.get(mandiId)
    if (!mandi) return respond([])

    const usable = world.vehicles.filter((v) => v.capacityKg >= lot.weightKg)
    const costed = usable.map((vehicle) => {
      const route = optimiseRoute(lot.pickup, [], mandi.place, vehicle.fuelKmPerLitre)
      return { vehicle, cost: estimateVehicleCost(vehicle, route.distanceKm) }
    })
    const cheapest = Math.min(...costed.map((c) => c.cost))

    const scored = costed.map(({ vehicle, cost }) =>
      scoreVehicle(
        vehicle,
        world.parties.get(vehicle.transporterId)!,
        lot.weightKg,
        roadDistanceKm(lot.pickup, vehicle.place),
        cost,
        cheapest,
      ),
    )
    scored.sort((a, b) => b.match.score - a.match.score)
    return respond(scored.slice(0, 6))
  },

  async openRequests(): Promise<TransportRequest[]> {
    return respond(world.pool.filter((r) => r.status === 'open'))
  },

  async returnLoads(): Promise<ReturnLoad[]> {
    return respond(world.returnLoads, 150)
  },

  async book(lot: HarvestLot, candidate: CandidateMandi): Promise<Trip> {
    const trip: Trip = {
      id: `AG${Math.floor(1000 + Math.random() * 8999)}`,
      vehicleId: candidate.vehicle.id,
      transporterId: candidate.vehicle.transporterId,
      lotId: lot.id,
      route: candidate.route,
      requestIds: candidate.aggregation.partners.map((p) => p.request.id),
      mandiId: candidate.mandi.id,
      status: 'assigned',
      progress: 0,
      events: [
        { at: new Date().toISOString(), label: 'Booking confirmed', done: true },
        { at: new Date().toISOString(), label: 'Vehicle assigned', done: true },
        { at: '', label: 'Pickup started', done: false },
        { at: '', label: 'Pooled lots collected', done: false },
        { at: '', label: 'In transit', done: false },
        { at: '', label: 'Delivered', done: false },
      ],
    }
    mutate((d) => {
      d.trips.unshift(trip)
      const stored = d.lots.find((l) => l.id === lot.id)
      if (stored) stored.status = 'booked'
    })
    return respond(trip, 500)
  },

  async myTrips(): Promise<Trip[]> {
    return respond(getState().trips)
  },

  async trip(id: string): Promise<Trip | null> {
    return respond(getState().trips.find((t) => t.id === id) ?? null, 80)
  },

  /**
   * Advances a trip one step. Live tracking in this build is a simulation and
   * the interface says so - see the note on the tracking screen.
   */
  async advance(tripId: string): Promise<Trip | null> {
    mutate((d) => {
      const trip = d.trips.find((t) => t.id === tripId)
      if (!trip) return
      const next = trip.events.findIndex((e) => !e.done)
      if (next === -1) return
      trip.events[next] = { ...trip.events[next], at: new Date().toISOString(), done: true }
      const doneCount = trip.events.filter((e) => e.done).length
      trip.progress = Math.min(1, (doneCount - 2) / (trip.events.length - 2))
      trip.status =
        doneCount >= trip.events.length
          ? 'delivered'
          : doneCount >= 5
            ? 'in-transit'
            : doneCount >= 3
              ? 'pickup'
              : 'assigned'
      const lot = d.lots.find((l) => l.id === trip.lotId)
      if (lot) lot.status = trip.status === 'delivered' ? 'sold' : 'in-transit'
      if (trip.status === 'delivered' && !d.soldLotIds.includes(trip.lotId)) {
        d.soldLotIds.push(trip.lotId)
      }
    })
    return respond(getState().trips.find((t) => t.id === tripId) ?? null, 120)
  },
}
