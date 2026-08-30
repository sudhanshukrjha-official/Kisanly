import { useEffect, useRef, useState } from 'react'
import type { RouteResult } from '@/types/domain'
import type { MapMarker } from './map-types'
import { loadGoogleMaps } from '@/lib/maps'
import { cn } from '@/lib/utils'

/**
 * The Google basemap, used when a key is configured.
 *
 * Everything here is best-effort. If the script fails to load, the key is
 * rejected, or the account has no billing, this reports failure upward and
 * MapPanel falls back to the MapLibre map on committed tiles - which is the
 * map the app shipped with and still works with no network at all.
 */

const MARKER_COLOR: Record<MapMarker['kind'], string> = {
  you: '#14532d',
  partner: '#2f8a4e',
  mandi: '#b7791f',
  vehicle: '#1f2937',
  equipment: '#8a6a3c',
  collection: '#2f8a4e',
}

function pin(color: string, size: number) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="${color}" stroke="#ffffff" stroke-width="3"/></svg>`
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`
}

export default function GoogleMapView({
  markers = [],
  route,
  className,
  interactive = true,
  onFail,
}: {
  markers?: MapMarker[]
  route?: RouteResult | null
  className?: string
  fit?: 'markers' | 'district'
  interactive?: boolean
  onFail?: () => void
}) {
  const container = useRef<HTMLDivElement>(null)
  const map = useRef<google.maps.Map | null>(null)
  const drawn = useRef<{ markers: google.maps.Marker[]; lines: google.maps.Polyline[] }>({
    markers: [],
    lines: [],
  })
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let cancelled = false

    loadGoogleMaps()
      .then((maps) => {
        if (cancelled || !container.current || map.current) return
        map.current = new maps.Map(container.current, {
          center: { lat: 20.0, lng: 73.9 },
          zoom: 9,
          disableDefaultUI: !interactive,
          gestureHandling: interactive ? 'greedy' : 'none',
          clickableIcons: false,
        })
        setReady(true)
      })
      .catch(() => {
        if (!cancelled) onFail?.()
      })

    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const maps = window.google?.maps
    if (!ready || !map.current || !maps) return

    for (const m of drawn.current.markers) m.setMap(null)
    for (const l of drawn.current.lines) l.setMap(null)
    drawn.current = { markers: [], lines: [] }

    const bounds = new maps.LatLngBounds()

    for (const marker of markers) {
      const position = { lat: marker.lat, lng: marker.lng }
      drawn.current.markers.push(
        new maps.Marker({
          position,
          map: map.current,
          title: marker.label,
          icon: { url: pin(MARKER_COLOR[marker.kind], marker.kind === 'you' ? 20 : 16) },
        }),
      )
      bounds.extend(position)
    }

    if (route?.stops.length) {
      const path = route.stops.map((s) => ({ lat: s.lat, lng: s.lng }))
      drawn.current.lines.push(
        new maps.Polyline({
          path,
          map: map.current,
          strokeColor: '#14532d',
          strokeOpacity: 0.85,
          strokeWeight: 3,
        }),
      )
      for (const p of path) bounds.extend(p)
    }

    if (!bounds.isEmpty()) {
      map.current.fitBounds(bounds, { top: 48, right: 48, bottom: 48, left: 48 })
    }
  }, [ready, markers, route])

  return <div ref={container} className={cn('w-full overflow-hidden rounded-xl', className)} />
}
