/**
 * Downloads OpenStreetMap raster tiles for the Nashik bounding box into
 * public/tiles, so the map renders with the network unplugged.
 *
 * Zoom 7-12. The district view fits at about zoom 8.5, so a source that starts
 * at 9 draws nothing at all - that was the original bug. Roughly 500 tiles and
 * a few megabytes; deeper zooms are left to overzoom rather than bulk-downloaded
 */
import { mkdirSync, existsSync, writeFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const OUT = resolve(root, 'public/tiles')

const BOUNDS = { west: 73.3, south: 19.5, east: 75.1, north: 20.8 }
const ZOOMS = [7, 8, 9, 10, 11, 12]

const lngToX = (lng, z) => Math.floor(((lng + 180) / 360) * 2 ** z)
const latToY = (lat, z) => {
  const rad = (lat * Math.PI) / 180
  return Math.floor(((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * 2 ** z)
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

let fetched = 0
let skipped = 0

for (const z of ZOOMS) {
  const x0 = lngToX(BOUNDS.west, z)
  const x1 = lngToX(BOUNDS.east, z)
  const y0 = latToY(BOUNDS.north, z)
  const y1 = latToY(BOUNDS.south, z)

  for (let x = x0; x <= x1; x++) {
    for (let y = y0; y <= y1; y++) {
      const dir = resolve(OUT, String(z), String(x))
      const file = resolve(dir, `${y}.png`)
      if (existsSync(file)) {
        skipped++
        continue
      }
      mkdirSync(dir, { recursive: true })
      const res = await fetch(`https://tile.openstreetmap.org/${z}/${x}/${y}.png`, {
        headers: { 'user-agent': 'FarmApp/0.1 (SIH prototype; offline demo tile cache)' },
      })
      if (!res.ok) {
        console.warn(`  ${z}/${x}/${y} -> ${res.status}`)
        continue
      }
      writeFileSync(file, Buffer.from(await res.arrayBuffer()))
      fetched++
      // Be a good citizen with a free tile service.
      await sleep(120)
    }
  }
  console.log(`zoom ${z} done`)
}

console.log(`fetched ${fetched} tiles, ${skipped} already present, into public/tiles`)
