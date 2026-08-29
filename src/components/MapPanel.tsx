import { lazy, Suspense } from 'react'
import type { RouteResult } from '@/types/domain'
import type { MapMarker } from './map-types'
import { cn } from '@/lib/utils'

const MapView = lazy(() => import('./MapView'))

/**
 * The map library is the heaviest thing in the build and no first paint needs
 * it, so it arrives in its own chunk behind a placeholder that occupies the
 * same space. Screens import this, never MapView directly. It is not called
 * `Map` because that would shadow the built-in every module also needs.
 */
export function MapPanel(props: {
  markers?: MapMarker[]
  route?: RouteResult | null
  className?: string
  fit?: 'markers' | 'district'
  interactive?: boolean
}) {
  return (
    <Suspense
      fallback={
        <div
          className={cn(
            'flex items-center justify-center rounded-xl border border-line bg-[#eef0e9]',
            props.className,
          )}
        >
          <span className="text-[12.5px] text-ink-faint">Loading map…</span>
        </div>
      }
    >
      <MapView {...props} />
    </Suspense>
  )
}

export { placeMarker } from './map-types'
export type { MapMarker } from './map-types'
