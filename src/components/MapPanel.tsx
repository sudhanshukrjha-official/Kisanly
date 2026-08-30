import { Component, lazy, Suspense, useState, type ReactNode } from 'react'
import type { RouteResult } from '@/types/domain'
import type { MapMarker } from './map-types'
import { hasGoogleMaps } from '@/lib/maps'
import { cn } from '@/lib/utils'

const MapView = lazy(() => import('./MapView'))
const GoogleMapView = lazy(() => import('./GoogleMapView'))

/**
 * The map library is the heaviest thing in the build and no first paint needs
 * it, so it arrives in its own chunk behind a placeholder that occupies the
 * same space. Screens import this, never MapView directly. It is not called
 * `Map` because that would shadow the built-in every module also needs.
 *
 * Which map arrives depends on whether a Google key is configured. If it is but
 * the script will not load - no billing, a bad key, no network - the Google
 * view reports failure and we fall back to MapLibre on committed tiles, which
 * needs neither a key nor a network.
 *
 * And if the map cannot be drawn at all, the panel says so and the rest of the
 * screen carries on. A map is an illustration of figures that are computed
 * elsewhere; it must never be able to take a page down with it.
 */
export function MapPanel(props: {
  markers?: MapMarker[]
  route?: RouteResult | null
  className?: string
  fit?: 'markers' | 'district'
  interactive?: boolean
}) {
  const [googleFailed, setGoogleFailed] = useState(false)
  const useGoogle = hasGoogleMaps() && !googleFailed

  return (
    <MapBoundary className={props.className}>
      <Suspense fallback={<MapPlaceholder className={props.className}>Loading map…</MapPlaceholder>}>
        {useGoogle ? (
          <GoogleMapView {...props} onFail={() => setGoogleFailed(true)} />
        ) : (
          <MapView {...props} />
        )}
      </Suspense>
    </MapBoundary>
  )
}

function MapPlaceholder({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div
      className={cn(
        'flex items-center justify-center rounded-xl border border-line bg-[#eef0e9]',
        className,
      )}
    >
      <span className="text-[12.5px] text-ink-faint">{children}</span>
    </div>
  )
}

class MapBoundary extends Component<
  { children: ReactNode; className?: string },
  { failed: boolean }
> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (this.state.failed) {
      return (
        <MapPlaceholder className={this.props.className}>
          Map unavailable — the figures below are unaffected
        </MapPlaceholder>
      )
    }
    return this.props.children
  }
}

export { placeMarker } from './map-types'
export type { MapMarker } from './map-types'
