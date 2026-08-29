import type {
  DemandAlert,
  EquipmentBooking,
  EquipmentCategory,
  EquipmentListing,
  EquipmentRequest,
  Place,
  ScoredListing,
} from '@/types/domain'
import { accountsById, getWorld, id, mutate, now, respond } from './db'
import { demandAlerts, estimateTotal, scoreListings, type EquipmentSearch } from '@/engine/equipment'

export interface CreateListingInput {
  ownerId: string
  category: EquipmentCategory
  brand: string
  name: string
  ratePerHour: number
  condition: EquipmentListing['condition']
  place: Place
  operatorAvailable: boolean
  operatorRatePerHour: number
  transportAvailable: boolean
  transportCharge: number
}

export const equipmentService = {
  async search(search: EquipmentSearch): Promise<ScoredListing[]> {
    const world = getWorld()
    const booked = world.equipmentBookings.map((b) => ({ listingId: b.listingId, date: b.date }))
    return respond(scoreListings(world.listings, accountsById(), booked, search), 300)
  },

  async listing(listingId: string): Promise<EquipmentListing | null> {
    return respond(getWorld().listings.find((l) => l.id === listingId) ?? null, 60)
  },

  async listingsOf(ownerId: string): Promise<EquipmentListing[]> {
    return respond(getWorld().listings.filter((l) => l.ownerId === ownerId))
  },

  async createListing(input: CreateListingInput): Promise<EquipmentListing> {
    if (!input.brand.trim() || !input.name.trim()) throw new Error('Give the machine a make and model')
    if (!(input.ratePerHour > 0)) throw new Error('Enter an hourly rate')

    return mutate((draft) => {
      const listing: EquipmentListing = {
        id: id('listing'),
        ownerId: input.ownerId,
        category: input.category,
        brand: input.brand.trim(),
        name: input.name.trim(),
        ratePerHour: Math.round(input.ratePerHour),
        condition: input.condition,
        place: input.place,
        operatorAvailable: input.operatorAvailable,
        operatorRatePerHour: Math.round(input.operatorRatePerHour),
        transportAvailable: input.transportAvailable,
        transportCharge: Math.round(input.transportCharge),
        createdAt: now(),
      }
      draft.listings.push(listing)
      return listing
    })
  },

  async removeListing(listingId: string): Promise<void> {
    mutate((draft) => {
      draft.listings = draft.listings.filter((l) => l.id !== listingId)
    })
    return respond(undefined, 80)
  },

  async bookings(): Promise<EquipmentBooking[]> {
    return respond(getWorld().equipmentBookings)
  },

  async bookingsOf(farmerId: string): Promise<EquipmentBooking[]> {
    return respond(getWorld().equipmentBookings.filter((b) => b.farmerId === farmerId))
  },

  async bookingsForListing(listingId: string): Promise<EquipmentBooking[]> {
    return respond(getWorld().equipmentBookings.filter((b) => b.listingId === listingId))
  },

  async book(input: {
    listingId: string
    farmerId: string
    date: string
    startHour: number
    endHour: number
    withOperator: boolean
    withTransport: boolean
  }): Promise<EquipmentBooking> {
    const world = getWorld()
    const listing = world.listings.find((l) => l.id === input.listingId)
    if (!listing) throw new Error('That listing no longer exists')

    const hours = input.endHour - input.startHour
    if (hours <= 0) throw new Error('The end time must be after the start time')

    const clash = world.equipmentBookings.some(
      (b) =>
        b.listingId === input.listingId &&
        b.date === input.date &&
        input.startHour < b.endHour &&
        b.startHour < input.endHour,
    )
    if (clash) throw new Error('That machine is already booked for part of this slot')

    const search: EquipmentSearch = {
      category: listing.category,
      place: listing.place,
      date: input.date,
      hours,
      needsOperator: input.withOperator,
      needsTransport: input.withTransport,
    }

    return mutate((draft) => {
      const booking: EquipmentBooking = {
        id: id('booking'),
        listingId: listing.id,
        farmerId: input.farmerId,
        date: input.date,
        startHour: input.startHour,
        endHour: input.endHour,
        withOperator: input.withOperator,
        withTransport: input.withTransport,
        equipmentCost: listing.ratePerHour * hours,
        operatorCost:
          input.withOperator && listing.operatorAvailable ? listing.operatorRatePerHour * hours : 0,
        transportCost:
          input.withTransport && listing.transportAvailable ? listing.transportCharge : 0,
        total: estimateTotal(listing, search),
        createdAt: now(),
      }
      draft.equipmentBookings.push(booking)
      return booking
    })
  },

  // --------------------------------------------------------------- demand

  async openRequests(): Promise<EquipmentRequest[]> {
    return respond(getWorld().equipmentRequests.filter((r) => r.status === 'open'))
  },

  async postRequest(input: {
    farmerId: string
    farmerName: string
    category: EquipmentCategory
    place: Place
    date: string
    hours: number
  }): Promise<EquipmentRequest> {
    return mutate((draft) => {
      const request: EquipmentRequest = {
        id: id('eqreq'),
        farmerId: input.farmerId,
        farmerName: input.farmerName,
        category: input.category,
        place: input.place,
        date: input.date,
        hours: input.hours,
        status: 'open',
        createdAt: now(),
      }
      draft.equipmentRequests.push(request)
      return request
    })
  },

  /** Clusters of open requests, computed from the records rather than staged. */
  async demandAlerts(): Promise<DemandAlert[]> {
    return respond(demandAlerts(getWorld().equipmentRequests), 220)
  },
}
