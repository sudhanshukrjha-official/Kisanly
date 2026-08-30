/**
 * Downloads raster basemap tiles for the Nashik bounding box into public/tiles,
 * so the map renders with the network unplugged.
 *
 * Tiles come from the OpenStreetMap Germany mirror. Two earlier attempts are
 * worth remembering:
 *
 *   tile.openstreetmap.org refuses bulk downloads by answering HTTP 200 with a
 *   placeholder image. That is worse than an error - 526 identical "tile
 *   unavailable" images cache perfectly and render a map that is present, blank
 *   and silent. The identical-tile guard at the end of this file exists so that
 *   can never pass unnoticed again.
 *
 *   CARTO's basemaps now want an API key and stamp "API KEY REQUIRED" across
 *   every tile - real map data, defaced. Distinctness alone would not have
 *   caught it; the screenshot in scripts/browser-check.mjs did.
 *
 * Zoom 7-12. The district view fits at about zoom 8.5, and a source that starts
 * at 9 draws nothing at all, which was a separate bug with the same symptom.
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
      // A community mirror will drop the connection if pushed, so retry on a
      // network error as well as on a rate-limit status, and go slowly.
      let saved = false
      for (let attempt = 0; attempt < 6 && !saved; attempt++) {
        try {
          const res = await fetch(`https://tile.openstreetmap.de/${z}/${x}/${y}.png`, {
            headers: { 'user-agent': 'Kisanly/0.1 (SIH prototype; offline demo tile cache)' },
          })
          if (res.status === 429 || res.status >= 500) {
            await sleep(2000 * 2 ** attempt)
            continue
          }
          if (!res.ok) {
            console.warn(`  ${z}/${x}/${y} -> ${res.status}`)
            break
          }
          writeFileSync(file, Buffer.from(await res.arrayBuffer()))
          saved = true
          fetched++
        } catch {
          await sleep(2000 * 2 ** attempt)
        }
      }
      if (!saved) console.warn(`  ${z}/${x}/${y} -> gave up`)
      // Be a good citizen with a free community tile service.
      await sleep(250)
    }
  }
  console.log(`zoom ${z} done`)
}

console.log(`fetched ${fetched} tiles, ${skipped} already present, into public/tiles`)

// A provider that refuses bulk downloads tends to answer 200 with the same
// placeholder every time. Distinct tiles are the only proof we got a map.
const { createHash } = await import('node:crypto')
const { readFileSync, readdirSync, statSync } = await import('node:fs')
const hashes = new Set()
let counted = 0
const walk = (dir) => {
  for (const entry of readdirSync(dir)) {
    const full = resolve(dir, entry)
    if (statSync(full).isDirectory()) walk(full)
    else if (entry.endsWith('.png')) {
      hashes.add(createHash('md5').update(readFileSync(full)).digest('hex'))
      counted++
    }
  }
}
walk(OUT)
console.log(`${hashes.size} distinct images across ${counted} tiles`)
if (counted > 4 && hashes.size < counted / 2) {
  console.error(
    'These tiles are nearly all identical, which means the provider served a ' +
      'placeholder rather than a map. Do not commit them.',
  )
  process.exit(1)
}
