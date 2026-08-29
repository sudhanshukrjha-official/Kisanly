import type {
  DemandAlert,
  EquipmentBooking,
  EquipmentListing,
  EquipmentRequest,
  GroupBooking,
  ScoredListing,
} from '@/types/domain'
import { getState, mutate, respond, world } from './db'
import {
  availabilityOn,
  demandAlerts,
  estimateTotal,
  formGroupBooking,
  scoreListings,
  type EquipmentSearch,
} from '@/engine/equipment'

export interface BookEquipmentInput {
  listingId: string
  lotId: string | null
  date: string
  startHour: number
  endHour: number
  withOperator: boolean
  withTransport: boolean
}

export const equipmentService = {
  async search(search: EquipmentSearch): Promise<ScoredListing[]> {
    return respond(scoreListings(world.listings, world.parties, search), 380)
  },

  async listing(id: string): Promise<EquipmentListing | null> {
    return respond(world.listings.find((l) => l.id === id) ?? null, 80)
  },

  async owner(id: string) {
    return respond(world.parties.get(id) ?? null, 60)
  },

  async listingsOwnedBy(ownerId: string): Promise<EquipmentListing[]> {
    return respond(world.listings.filter((l) => l.ownerId === ownerId))
  },

  async openRequests(): Promise<EquipmentRequest[]> {
    return respond(world.equipmentRequests.filter((r) => r.status === 'open'))
  },

  /** Demand Alerts, clustered from the open requests rather than written out. */
  async demandAlerts(): Promise<DemandAlert[]> {
    return respond(demandAlerts(world.equipmentRequests), 300)
  },

  /**
   * The Group Booking available on a listing for a date, if the open requests
   * around it actually add up to one.
   */
  async groupBookingFor(listingId: string, date: string): Promise<GroupBooking | null> {
    const listing = world.listings.find((l) => l.id === listingId)
    if (!listing) return respond(null)
    const names = new Map([...world.parties].map(([id, p]) => [id, p.name]))
    const nearby = world.equipmentRequests.filter((r) => r.category === listing.category)
    return respond(formGroupBooking(listing, nearby, names, date), 260)
  },

  async bookings(): Promise<EquipmentBooking[]> {
    return respond(getState().bookings)
  },

  availability(listing: EquipmentListing, date: string) {
    return availabilityOn(listing, date)
  },

  async book(input: BookEquipmentInput): Promise<EquipmentBooking> {
    const listing = world.listings.find((l) => l.id === input.listingId)
    if (!listing) throw new Error(`No listing ${input.listingId}`)

    const hours = input.endHour - input.startHour
    if (hours <= 0) throw new Error('End time must be after start time')

    const clash = getState().bookings.some(
      (b) =>
        b.listingId === input.listingId &&
        b.date === input.date &&
        input.startHour < b.endHour &&
        b.startHour < input.endHour,
    )
    if (clash) throw new Error('That machine is already booked for part of this slot')
    if (availabilityOn(listing, input.date) !== 'available') {
      throw new Error('That machine is not available on this date')
    }

    const search: EquipmentSearch = {
      category: listing.category,
      place: listing.place,
      date: input.date,
      hours,
      needsOperator: input.withOperator,
      needsTransport: input.withTransport,
    }

    const equipmentCost = listing.ratePerHour * hours
    const operatorCost = input.withOperator && listing.operatorAvailable
      ? listing.operatorRatePerHour * hours
      : 0
    const transportCost = input.withTransport && listing.transportAvailable ? listing.transportCharge : 0

    const booking: EquipmentBooking = {
      id: `booking-${Date.now()}`,
      listingId: listing.id,
      farmerId: world.you.id,
      lotId: input.lotId,
      date: input.date,
      startHour: input.startHour,
      endHour: input.endHour,
      withOperator: input.withOperator,
      withTransport: input.withTransport,
      equipmentCost,
      operatorCost,
      transportCost,
      total: estimateTotal(listing, search),
      groupBookingId: null,
    }

    mutate((d) => {
      d.bookings.unshift(booking)
    })
    return respond(booking, 450)
  },
}
