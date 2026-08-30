/**
 * The slice of the Google Maps JS API this app actually touches.
 *
 * Hand-written rather than pulled from `@types/google.maps` on purpose: the
 * full package describes an enormous surface, and the point of declaring it
 * here is that the list below is exactly what a reader has to check when the
 * fallback path is being reasoned about. Anything not in this file is not used.
 */

declare namespace google.maps {
  interface LatLngLiteral {
    lat: number
    lng: number
  }

  class LatLng {
    constructor(lat: number, lng: number)
  }

  class LatLngBounds {
    constructor()
    extend(point: LatLngLiteral | LatLng): LatLngBounds
    isEmpty(): boolean
  }

  interface Padding {
    top: number
    right: number
    bottom: number
    left: number
  }

  interface MapOptions {
    center?: LatLngLiteral
    zoom?: number
    disableDefaultUI?: boolean
    zoomControl?: boolean
    gestureHandling?: string
    mapTypeId?: string
    clickableIcons?: boolean
    styles?: unknown[]
  }

  class Map {
    constructor(element: HTMLElement, options?: MapOptions)
    fitBounds(bounds: LatLngBounds, padding?: number | Padding): void
    setCenter(latLng: LatLngLiteral): void
    setZoom(zoom: number): void
  }

  interface MarkerOptions {
    position: LatLngLiteral
    map?: Map | null
    title?: string
    icon?: unknown
  }

  class Marker {
    constructor(options?: MarkerOptions)
    setMap(map: Map | null): void
  }

  interface PolylineOptions {
    path: LatLngLiteral[]
    map?: Map | null
    strokeColor?: string
    strokeOpacity?: number
    strokeWeight?: number
  }

  class Polyline {
    constructor(options?: PolylineOptions)
    setMap(map: Map | null): void
  }

  enum TravelMode {
    DRIVING = 'DRIVING',
  }

  enum DistanceMatrixStatus {
    OK = 'OK',
  }

  interface DistanceMatrixRequest {
    origins: LatLngLiteral[]
    destinations: LatLngLiteral[]
    travelMode: TravelMode
  }

  interface DistanceMatrixResponseElement {
    status: string
    distance?: { value: number; text: string }
    duration?: { value: number; text: string }
  }

  interface DistanceMatrixResponseRow {
    elements: DistanceMatrixResponseElement[]
  }

  interface DistanceMatrixResponse {
    rows: DistanceMatrixResponseRow[]
  }

  class DistanceMatrixService {
    getDistanceMatrix(
      request: DistanceMatrixRequest,
      callback: (
        response: DistanceMatrixResponse | null,
        status: DistanceMatrixStatus | string,
      ) => void,
    ): void
  }
}

interface Window {
  google?: { maps: typeof google.maps }
}
