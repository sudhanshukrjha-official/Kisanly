import type {
  DemandAlert,
  EquipmentCategory,
  EquipmentListing,
  EquipmentRequest,
  GroupBooking,
  Party,
  Place,
  ScoredListing,
} from '@/types/domain'
import { centroid, roadDistanceKm } from './geo'
import { weighted } from './recommend'

/**
 * Equipment Match Score. A different set of factors from the Vehicle Match
 * Score, and deliberately not comparable to it - see CONTEXT.md under
 * "Match Score".
 */
export interface EquipmentSearch {
  category: EquipmentCategory | 'all'
  place: Place
  date: string
  hours: number
  budgetPerHour?: number
  needsOperator?: boolean
  needsTransport?: boolean
}

export function scoreListings(
  listings: EquipmentListing[],
  owners: Map<string, Party>,
  search: EquipmentSearch,
): ScoredListing[] {
  const relevant = listings.filter(
    (l) => search.category === 'all' || l.category === search.category,
  )
  if (!relevant.length) return []

  const cheapest = Math.min(...relevant.map((l) => l.ratePerHour))

  return relevant
    .map((listing) => {
      const owner = owners.get(listing.ownerId)!
      const distanceKm = roadDistanceKm(search.place, listing.place)
      const available = availabilityOn(listing, search.date)

      const factors = [
        {
          label: 'Distance',
          weight: 0.25,
          score: clamp01(1 - distanceKm / 30),
          detail: `${distanceKm.toFixed(1)} km from your field`,
        },
        {
          label: 'Availability',
          weight: 0.25,
          score: available === 'available' ? 1 : available === 'maintenance' ? 0.1 : 0,
          detail:
            available === 'available'
              ? `Free on ${formatDay(search.date)}`
              : available === 'booked'
                ? 'Already booked that day'
                : 'Down for maintenance',
        },
        {
          label: 'Price',
          weight: 0.2,
          score: clamp01(cheapest / listing.ratePerHour),
          detail: `₹${listing.ratePerHour}/hour`,
        },
        {
          label: 'Owner rating',
          weight: 0.15,
          score: clamp01(listing.rating / 5),
          detail: `${listing.rating.toFixed(1)} across ${listing.totalBookings} bookings`,
        },
        {
          label: 'Condition',
          weight: 0.1,
          score: listing.condition === 'excellent' ? 1 : listing.condition === 'good' ? 0.75 : 0.4,
          detail: `${listing.condition}, serviced ${formatDay(listing.lastServicedOn)}`,
        },
        {
          label: 'Operator and transport',
          weight: 0.05,
          score:
            (listing.operatorAvailable ? 0.5 : 0) + (listing.transportAvailable ? 0.5 : 0),
          detail: [
            listing.operatorAvailable ? 'operator available' : 'no operator',
            listing.transportAvailable ? 'delivers to field' : 'collection only',
          ].join(', '),
        },
      ]

      return {
        listing,
        owner,
        distanceKm,
        match: weighted(factors),
        estimatedTotal: estimateTotal(listing, search),
      }
    })
    .sort((a, b) => b.match.score - a.match.score)
}

export function estimateTotal(listing: EquipmentListing, search: EquipmentSearch): number {
  const equipment = listing.ratePerHour * search.hours
  const operator = search.needsOperator && listing.operatorAvailable
    ? listing.operatorRatePerHour * search.hours
    : 0
  const transport = search.needsTransport && listing.transportAvailable ? listing.transportCharge : 0
  return equipment + operator + transport
}

export function availabilityOn(listing: EquipmentListing, date: string) {
  return listing.calendar.find((d) => d.date === date)?.state ?? 'available'
}

/** How far apart two Equipment Requests can be and still form one Demand Alert. */
export const DEMAND_RADIUS_KM = 8

/** Hours a machine and its operator can realistically work in one day. */
export const WORKING_DAY_HOURS = 10

/**
 * Demand Alerts. Clusters open Equipment Requests by category, place and date so
 * an owner can see there is a week of work within eight kilometres rather than
 * one enquiry at a time.
 */
export function demandAlerts(requests: EquipmentRequest[]): DemandAlert[] {
  const open = requests.filter((r) => r.status === 'open')
  const byCategory = new Map<EquipmentCategory, EquipmentRequest[]>()
  for (const r of open) {
    const list = byCategory.get(r.category) ?? []
    list.push(r)
    byCategory.set(r.category, list)
  }

  const alerts: DemandAlert[] = []
  for (const [category, group] of byCategory) {
    const clusters: EquipmentRequest[][] = []
    for (const request of group) {
      const cluster = clusters.find((c) =>
        c.some((other) => roadDistanceKm(other.place, request.place) <= DEMAND_RADIUS_KM),
      )
      if (cluster) cluster.push(request)
      else clusters.push([request])
    }
    for (const cluster of clusters) {
      if (cluster.length < 3) continue
      const dates = cluster.map((c) => c.date).sort()
      const c = centroid(cluster.map((r) => r.place))
      alerts.push({
        category,
        requests: cluster,
        centre: { ...cluster[0].place, lat: c.lat, lng: c.lng },
        radiusKm: DEMAND_RADIUS_KM,
        fromDate: dates[0],
        toDate: dates[dates.length - 1],
      })
    }
  }
  return alerts.sort((a, b) => b.requests.length - a.requests.length)
}

/**
 * Group Booking. Several Equipment Requests pooled onto one listing within a
 * single day. The saving is real but different in kind from Load Aggregation:
 * a machine that does three jobs in one village travels and sets up once, and
 * the transport charge is split rather than paid three times.
 */
export function formGroupBooking(
  listing: EquipmentListing,
  requests: EquipmentRequest[],
  farmerNames: Map<string, string>,
  date: string,
): GroupBooking | null {
  const sameDay = requests.filter((r) => r.date === date && r.category === listing.category)
  if (sameDay.length < 2) return null

  // A working day is what caps the pool, not a vehicle's capacity. Fill it
  // nearest-first and leave the rest for another day, rather than refusing the
  // whole group because one more job would not fit.
  const ordered = [...sameDay].sort(
    (a, b) => roadDistanceKm(listing.place, a.place) - roadDistanceKm(listing.place, b.place),
  )
  const taken: EquipmentRequest[] = []
  let totalHours = 0
  for (const request of ordered) {
    if (totalHours + request.hours > WORKING_DAY_HOURS) continue
    taken.push(request)
    totalHours += request.hours
  }
  if (taken.length < 2) return null

  const members = taken.map((r) => ({
    farmerId: r.farmerId,
    farmerName: farmerNames.get(r.farmerId) ?? 'Nearby farmer',
    hours: r.hours,
    distanceKm: roadDistanceKm(listing.place, r.place),
  }))

  // Everyone still pays for their own hours; what pooling splits is the one
  // trip the machine makes to the village.
  const soloCostEach = listing.ratePerHour * (totalHours / taken.length) + listing.transportCharge
  const pooledCostEach =
    listing.ratePerHour * (totalHours / taken.length) + listing.transportCharge / taken.length

  return {
    id: `group-${listing.id}-${date}`,
    listingId: listing.id,
    date,
    members,
    totalHours,
    soloCostEach,
    pooledCostEach,
    savingEach: soloCostEach - pooledCostEach,
  }
}

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n))
}

function formatDay(iso: string): string {
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
}
