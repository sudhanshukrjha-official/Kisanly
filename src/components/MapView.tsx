import { useEffect, useRef } from 'react'
import maplibregl, { type Map as MapLibreMap } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import type { Place, RouteResult } from '@/types/domain'
import type { MapMarker } from './map-types'
import { NASHIK_BOUNDS } from '@/data/geography'
import { cn } from '@/lib/utils'

const MARKER_STYLE: Record<MapMarker['kind'], { color: string; ring: string; size: number }> = {
  you: { color: '#14532d', ring: '#ffffff', size: 16 },
  partner: { color: '#2f8a4e', ring: '#ffffff', size: 12 },
  mandi: { color: '#b7791f', ring: '#ffffff', size: 15 },
  vehicle: { color: '#1f2937', ring: '#ffffff', size: 13 },
  equipment: { color: '#8a6a3c', ring: '#ffffff', size: 12 },
  collection: { color: '#2f8a4e', ring: '#14532d', size: 11 },
}

/**
 * A real basemap on real coordinates, served from tiles committed to the repo
 * (scripts/fetch-tiles.mjs).
 *
 * The source must start at a zoom low enough to cover the whole district in one
 * view. Fitting the Nashik bounding box in a typical card lands at about zoom
 * 8.5, and MapLibre draws nothing at all below a raster source's minzoom - so a
 * source starting at 9 renders a blank grey panel with no error. Tiles go down
 * to 7 for that reason; above 12 the tiles are overzoomed rather than fetched.
 */
export default function MapView({
  markers = [],
  route,
  className,
  fit = 'markers',
  interactive = true,
}: {
  markers?: MapMarker[]
  route?: RouteResult | null
  className?: string
  fit?: 'markers' | 'district'
  interactive?: boolean
}) {
  const container = useRef<HTMLDivElement>(null)
  const map = useRef<MapLibreMap | null>(null)
  const markerRefs = useRef<maplibregl.Marker[]>([])

  useEffect(() => {
    if (!container.current || map.current) return

    map.current = new maplibregl.Map({
      container: container.current,
      interactive,
      minZoom: 7.2,
      maxZoom: 13,
      attributionControl: { compact: true },
      style: {
        version: 8,
        sources: {
          osm: {
            type: 'raster',
            tiles: ['/tiles/{z}/{x}/{y}.png'],
            tileSize: 256,
            minzoom: 7,
            maxzoom: 12,
            attribution: '© OpenStreetMap contributors © CARTO',
          },
        },
        layers: [
          { id: 'bg', type: 'background', paint: { 'background-color': '#eef0e9' } },
          { id: 'osm', type: 'raster', source: 'osm', paint: { 'raster-opacity': 0.92 } },
        ],
      },
      bounds: NASHIK_BOUNDS,
      fitBoundsOptions: { padding: 40 },
    })

    if (interactive) {
      map.current.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right')
    }

    // A missing tile is silent otherwise, and a blank grey panel looks like a
    // styling problem rather than the data problem it is.
    map.current.on('error', (e) => {
      console.warn('[Kisanly map]', e.error?.message ?? e)
    })

    return () => {
      map.current?.remove()
      map.current = null
    }
  }, [interactive])

  useEffect(() => {
    const m = map.current
    if (!m) return

    const apply = () => {
      markerRefs.current.forEach((mk) => mk.remove())
      markerRefs.current = markers.map((marker) => {
        const style = MARKER_STYLE[marker.kind]
        const el = document.createElement('div')
        el.style.cssText = `width:${style.size}px;height:${style.size}px;border-radius:999px;background:${style.color};border:2.5px solid ${style.ring};box-shadow:0 1px 4px rgba(0,0,0,.28);cursor:${marker.label ? 'pointer' : 'default'}`
        const instance = new maplibregl.Marker({ element: el }).setLngLat([marker.lng, marker.lat])
        if (marker.label) {
          instance.setPopup(
            new maplibregl.Popup({ offset: 14, closeButton: false }).setText(marker.label),
          )
        }
        return instance.addTo(m)
      })

      const src = m.getSource('route') as maplibregl.GeoJSONSource | undefined
      const geometry = route
        ? {
            type: 'Feature' as const,
            properties: {},
            geometry: {
              type: 'LineString' as const,
              coordinates: route.stops.map((s: Place) => [s.lng, s.lat]),
            },
          }
        : null

      if (geometry) {
        if (src) {
          src.setData(geometry)
        } else {
          m.addSource('route', { type: 'geojson', data: geometry })
          m.addLayer({
            id: 'route-casing',
            type: 'line',
            source: 'route',
            paint: { 'line-color': '#ffffff', 'line-width': 7, 'line-opacity': 0.9 },
            layout: { 'line-cap': 'round', 'line-join': 'round' },
          })
          m.addLayer({
            id: 'route-line',
            type: 'line',
            source: 'route',
            paint: { 'line-color': '#14532d', 'line-width': 3.2 },
            layout: { 'line-cap': 'round', 'line-join': 'round' },
          })
        }
      } else if (src) {
        m.removeLayer('route-line')
        m.removeLayer('route-casing')
        m.removeSource('route')
      }

      const points = [
        ...markers.map((mk) => [mk.lng, mk.lat] as [number, number]),
        ...(route?.stops.map((s) => [s.lng, s.lat] as [number, number]) ?? []),
      ]
      if (fit === 'markers' && points.length > 1) {
        const bounds = points.reduce(
          (b, p) => b.extend(p),
          new maplibregl.LngLatBounds(points[0], points[0]),
        )
        m.fitBounds(bounds, { padding: 56, duration: 600, maxZoom: 11.2 })
      }
    }

    if (m.isStyleLoaded()) apply()
    else m.once('load', apply)
  }, [markers, route, fit])

  return (
    <div className={cn('relative overflow-hidden rounded-xl border border-line', className)}>
      <div ref={container} className="h-full w-full" />
    </div>
  )
}
