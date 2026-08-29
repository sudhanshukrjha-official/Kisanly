import type {
  Account,
  DemandAlert,
  EquipmentCategory,
  EquipmentListing,
  EquipmentRequest,
  Place,
  ScoredListing,
} from '@/types/domain'
import { centroid, roadDistanceKm } from './geo'
import { clamp01, weighted } from './score'

/**
 * Equipment Match Score. A different set of factors from anything in transport,
 * and deliberately not comparable to it - see CONTEXT.md under "Match Score".
 */
export interface EquipmentSearch {
  category: EquipmentCategory | 'all'
  place: Place
  date: string
  hours: number
  needsOperator?: boolean
  needsTransport?: boolean
}

export function scoreListings(
  listings: EquipmentListing[],
  owners: Map<string, Account>,
  bookedSlots: { listingId: string; date: string }[],
  search: EquipmentSearch,
): ScoredListing[] {
  const relevant = listings.filter((l) => search.category === 'all' || l.category === search.category)
  if (!relevant.length) return []

  const cheapest = Math.min(...relevant.map((l) => l.ratePerHour))

  return relevant
    .flatMap((listing) => {
      const owner = owners.get(listing.ownerId)
      if (!owner) return []

      const distanceKm = roadDistanceKm(search.place, listing.place)
      const taken = bookedSlots.some((b) => b.listingId === listing.id && b.date === search.date)
      const rating = averageRating(owner)

      const factors = [
        {
          label: 'Distance',
          weight: 0.3,
          score: clamp01(1 - distanceKm / 30),
          detail: `${distanceKm.toFixed(1)} km from you`,
        },
        {
          label: 'Availability',
          weight: 0.3,
          score: taken ? 0 : 1,
          detail: taken ? 'Already booked that day' : 'Free on the day you asked for',
        },
        {
          label: 'Price',
          weight: 0.2,
          score: clamp01(cheapest / listing.ratePerHour),
          detail: `₹${listing.ratePerHour}/hour`,
        },
        {
          label: 'Owner record',
          weight: 0.1,
          score: owner.ratingCount ? clamp01(rating / 5) : 0.5,
          detail: owner.ratingCount
            ? `${rating.toFixed(1)} across ${owner.ratingCount} ratings`
            : 'No ratings yet',
        },
        {
          label: 'Operator and transport',
          weight: 0.1,
          score: (listing.operatorAvailable ? 0.5 : 0) + (listing.transportAvailable ? 0.5 : 0),
          detail: [
            listing.operatorAvailable ? 'operator available' : 'no operator',
            listing.transportAvailable ? 'delivers to field' : 'collection only',
          ].join(', '),
        },
      ]

      return [
        {
          listing,
          owner,
          distanceKm,
          match: weighted(factors),
          estimatedTotal: estimateTotal(listing, search),
        },
      ]
    })
    .sort((a, b) => b.match.score - a.match.score)
}

export function averageRating(account: Account): number {
  return account.ratingCount ? account.ratingTotal / account.ratingCount : 0
}

export function estimateTotal(listing: EquipmentListing, search: EquipmentSearch): number {
  const equipment = listing.ratePerHour * search.hours
  const operator =
    search.needsOperator && listing.operatorAvailable ? listing.operatorRatePerHour * search.hours : 0
  const transport = search.needsTransport && listing.transportAvailable ? listing.transportCharge : 0
  return equipment + operator + transport
}

/** How far apart two Equipment Requests can be and still form one Demand Alert. */
export const DEMAND_RADIUS_KM = 8

/**
 * Demand Alerts. Clusters open Equipment Requests by category and place so an
 * owner sees a week of work within eight kilometres rather than one enquiry at
 * a time. Two requests are enough to be worth telling somebody about.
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
      if (cluster.length < 2) continue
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
