// Fetches the Government of India Agmarknet daily mandi price feed and writes a
// dated snapshot into src/data. See docs/adr/0003 — the app never calls this at
// runtime; it reads the committed snapshot.
import { writeFileSync, mkdirSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const RESOURCE = '9ef84268-d588-465a-a308-a864a43d0070'
const API_KEY = process.env.DATA_GOV_IN_KEY ?? '579b464db66ec23bdd000001cdd3946e44ce4aad7209ff7b23ac571b'
const STATE = 'Maharashtra'
// The public demo key caps a page at 10 records regardless of the limit asked for.
const PAGE_SIZE = 10
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

async function page(offset) {
  const url = new URL(`https://api.data.gov.in/resource/${RESOURCE}`)
  url.searchParams.set('api-key', API_KEY)
  url.searchParams.set('format', 'json')
  url.searchParams.set('limit', String(PAGE_SIZE))
  url.searchParams.set('offset', String(offset))
  url.searchParams.set('filters[state]', STATE)
  // The public key is aggressively rate limited; back off rather than give up.
  for (let attempt = 0; attempt < 8; attempt++) {
    const res = await fetch(url, {
      headers: {
        accept: 'application/json',
        // data.gov.in throttles clients that send no user agent.
        'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) FarmApp-snapshot/0.1',
      },
    })
    if (res.ok) return res.json()
    if (res.status !== 429) throw new Error(`Agmarknet responded ${res.status}`)
    await sleep(1000 * 2 ** attempt)
  }
  throw new Error('Agmarknet kept rate limiting us')
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const records = []
let offset = 0
for (;;) {
  const body = await page(offset)
  records.push(...(body.records ?? []))
  if (records.length >= Number(body.total ?? 0) || !body.records?.length) break
  offset += body.records.length
  await sleep(400)
}

const snapshot = {
  source: 'data.gov.in — Agmarknet, Ministry of Agriculture & Farmers Welfare',
  resource: RESOURCE,
  state: STATE,
  fetchedAt: new Date().toISOString(),
  arrivalDate: records[0]?.arrival_date ?? null,
  note: 'min_price / max_price / modal_price are rupees per quintal, as published.',
  records: records.map((r) => ({
    district: r.district,
    market: r.market,
    commodity: r.commodity,
    variety: r.variety,
    grade: r.grade,
    arrivalDate: r.arrival_date,
    minPricePerQuintal: Number(r.min_price),
    maxPricePerQuintal: Number(r.max_price),
    modalPricePerQuintal: Number(r.modal_price),
  })),
}

mkdirSync(resolve(root, 'src/data'), { recursive: true })
writeFileSync(resolve(root, 'src/data/mandi-prices.snapshot.json'), JSON.stringify(snapshot, null, 2))
console.log(`wrote ${snapshot.records.length} records, arrival date ${snapshot.arrivalDate}`)
