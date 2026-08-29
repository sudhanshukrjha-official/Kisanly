import type { GeoPoint, Place } from '@/types/domain'

export interface MapMarker extends GeoPoint {
  label?: string
  kind: 'you' | 'partner' | 'mandi' | 'vehicle' | 'equipment' | 'collection'
}

/**
 * Kept out of MapView so that building a marker list does not drag the whole
 * map library into a chunk that has not asked for it.
 */
export function placeMarker(place: Place, kind: MapMarker['kind'], label?: string): MapMarker {
  return { lat: place.lat, lng: place.lng, kind, label: label ?? place.name }
}
