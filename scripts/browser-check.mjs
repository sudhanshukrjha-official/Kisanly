/**
 * Drives the real app in real Chrome, with real CSS.
 *
 * jsdom applies no stylesheet, so it cannot see the one failure mode that looks
 * exactly like "the page is dead": an element painted over everything, or a
 * layout that puts the content somewhere the mouse never reaches. This uses the
 * Chrome already installed on the machine — no browser download — points it at
 * the dev server, and clicks with a real mouse at real coordinates.
 *
 * `node scripts/browser-check.mjs [url]`
 */
import { chromium } from 'playwright-core'

const URL = process.argv[2] ?? 'http://localhost:5173'
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'

let failures = 0
const check = (label, ok, detail = '') => {
  console.log(`${ok ? 'ok   ' : 'FAIL '} ${label}${detail ? ` — ${detail}` : ''}`)
  if (!ok) failures++
}

const browser = await chromium.launch({ executablePath: CHROME, headless: true })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })

const consoleErrors = []
const failedRequests = []
page.on('console', (m) => {
  if (m.type() !== 'error') return
  const where = m.location()
  consoleErrors.push(`${m.text()} @ ${where.url}:${where.lineNumber}`)
})
page.on('pageerror', (e) => consoleErrors.push(`pageerror: ${e.message}`))
page.on('requestfailed', (r) => {
  // Map libraries cancel in-flight tile requests whenever the view changes.
  // An aborted tile is routine, not a failure.
  const reason = r.failure()?.errorText ?? ''
  if (reason.includes('ERR_ABORTED') && r.url().includes('/tiles/')) return
  failedRequests.push(`${r.url()} — ${reason}`)
})
const notFound = []
page.on('response', (r) => {
  if (r.status() >= 400) notFound.push(`${r.status()} ${r.url()}`)
  // A module request answered with HTML is the classic stale-bundle symptom.
  const type = r.headers()['content-type'] ?? ''
  if (r.url().includes('/src/') && type.includes('text/html')) {
    failedRequests.push(`${r.url()} returned HTML, not a module`)
  }
})

await page.goto(URL, { waitUntil: 'networkidle' })
check('landing page loads', (await page.title()).includes('Kisanly'), await page.title())

// Start from a clean slate so the run does not depend on prior state.
await page.evaluate(() => localStorage.clear())
await page.reload({ waitUntil: 'networkidle' })

// --- register a farmer, entirely through the interface -------------------
await page.getByRole('link', { name: /start as a farmer/i }).click()
await page.waitForURL('**/accounts')
check('reached the accounts screen', await page.getByText(/create the first account/i).isVisible())

await page.getByPlaceholder('Your name').fill('Ramesh Pawar')
await page.getByPlaceholder('+91 …').fill('+91 98220 41125')
await page.getByRole('button', { name: /create account and continue/i }).click()
await page.waitForURL('**/app', { timeout: 10_000 })
check('registration signs you in', await page.getByText(/welcome, ramesh/i).isVisible())

// --- is anything actually covering the page? ----------------------------
const cover = await page.evaluate(() => {
  const cx = window.innerWidth / 2
  const cy = window.innerHeight / 2
  const el = document.elementFromPoint(cx, cy)
  const describe = (n) =>
    n ? `${n.tagName.toLowerCase()}.${String(n.className).slice(0, 60)}` : 'nothing'
  const offenders = [...document.querySelectorAll('body *')]
    .filter((n) => {
      const s = getComputedStyle(n)
      if (s.pointerEvents === 'none' || s.display === 'none' || s.visibility === 'hidden') return false
      if (s.position !== 'fixed' && s.position !== 'absolute') return false
      const r = n.getBoundingClientRect()
      return r.width >= window.innerWidth * 0.9 && r.height >= window.innerHeight * 0.9
    })
    .map(describe)
  return { atCentre: describe(el), offenders }
})
check('nothing full-screen intercepts the mouse', cover.offenders.length === 0, cover.offenders.join(', ') || cover.atCentre)

// --- can a real mouse actually hit the sidebar? -------------------------
// The sidebar renders once the account resolves, so wait for it rather than
// racing it - a locator asserted too early reports a bug that is not there.
await page.getByRole('link', { name: 'My Lots' }).first().waitFor({ state: 'visible', timeout: 8000 })
const lotsAll = page.getByRole('link', { name: 'My Lots' })
const lotsCount = await lotsAll.count()
const lots = lotsAll.first()
const visibility = await page.evaluate(() => {
  const links = [...document.querySelectorAll('a')].filter((a) =>
    (a.textContent ?? '').includes('My Lots'),
  )
  return links.map((a) => {
    const s = getComputedStyle(a)
    const r = a.getBoundingClientRect()
    return `${s.display}/${s.visibility}/${Math.round(r.width)}x${Math.round(r.height)}`
  })
})
check('sidebar link is visible', await lots.isVisible(), `${lotsCount} matches: ${visibility.join(' | ')}`)

const box = await lots.boundingBox()
check('sidebar link has a real position', Boolean(box), box && `x=${Math.round(box.x)} y=${Math.round(box.y)} w=${Math.round(box.width)}`)

if (box) {
  const hit = await page.evaluate(
    ([x, y]) => {
      const el = document.elementFromPoint(x, y)
      return el ? `${el.tagName.toLowerCase()} "${(el.textContent ?? '').trim().slice(0, 24)}"` : 'nothing'
    },
    [box.x + box.width / 2, box.y + box.height / 2],
  )
  check('the element at that point is the link itself', /my lots/i.test(hit), hit)
}

await lots.click({ timeout: 5000 })
await page.waitForURL('**/app/lots', { timeout: 5000 }).catch(() => {})
check('clicking the sidebar navigates', page.url().includes('/app/lots'), page.url())

// --- and a button -------------------------------------------------------
await page.getByRole('button', { name: /add a lot/i }).first().click()
check('clicking a button opens the form', await page.getByText(/what you have, how much/i).isVisible())

// The form mounts with a fade, and clicking its submit button in the same tick
// as it appears lands on the header toggle underneath instead - which closes
// the form and creates nothing. Let it settle first.
await page.waitForTimeout(400)
await page.getByRole('button', { name: /^add lot$/i }).click()
// Wait for the lot to appear rather than guessing at a delay: the service layer
// is deliberately async (docs/adr/0002), so a fixed timeout here fails for
// timing reasons and reads like a broken feature.
const created = await page
  .locator('h3', { hasText: /^Onion$/ })
  .first()
  .waitFor({ state: 'visible', timeout: 6000 })
  .then(() => true)
  .catch(() => false)
check(
  'the lot was created',
  created,
  created ? '' : (await page.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').slice(0, 900))),
)

// --- the map, on a screen that has one ----------------------------------
await page.getByRole('link', { name: 'Send to Market' }).click()
await page.waitForTimeout(3500)
const map = await page.evaluate(() => {
  const canvas = document.querySelector('canvas')
  if (!canvas) return { present: false }
  const r = canvas.getBoundingClientRect()
  return { present: true, width: Math.round(r.width), height: Math.round(r.height) }
})
check('the map canvas renders', map.present && map.width > 100 && map.height > 100, JSON.stringify(map))

const tiles = await page.evaluate(async () => {
  // A tile the fetch script actually downloaded, not an arbitrary one:
  // a missing tile falls through to index.html and would look like a pass.
  const res = await fetch('/tiles/9/360/225.png')
  return { status: res.status, type: res.headers.get('content-type') }
})
check('map tiles are served as images', tiles.status === 200 && String(tiles.type).includes('image'), JSON.stringify(tiles))

// --- the same app on a phone --------------------------------------------
// Both users are standing in a field or sitting in a cab, so the phone layout
// is the real one. The failure this catches is a table or a map forcing the
// body wider than the screen, which turns every tap into a scroll.
await page.setViewportSize({ width: 390, height: 844 })
await page.waitForTimeout(1200)

const overflow = await page.evaluate(() => ({
  scrollWidth: document.documentElement.scrollWidth,
  clientWidth: document.documentElement.clientWidth,
  widest: [...document.querySelectorAll('body *')]
    .filter((n) => n.getBoundingClientRect().right > window.innerWidth + 1)
    .slice(0, 3)
    .map((n) => `${n.tagName.toLowerCase()}.${String(n.className).slice(0, 40)}`),
}))
check(
  'the phone layout does not scroll sideways',
  overflow.scrollWidth <= overflow.clientWidth + 1,
  `${overflow.scrollWidth} vs ${overflow.clientWidth}${overflow.widest.length ? ` — ${overflow.widest.join(', ')}` : ''}`,
)

// Every farmer screen at phone width, not just the one we happened to land on.
for (const [label, link] of [
  ['My Lots', 'My Lots'],
  ['Send to Market', 'Send to Market'],
  ['Trips', 'Trips'],
  ['Equipment', 'Equipment'],
]) {
  await page.getByRole('button', { name: /menu/i }).click()
  await page.waitForTimeout(250)
  await page.getByRole('link', { name: link }).first().click()
  await page.waitForTimeout(900)
  const wide = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    client: document.documentElement.clientWidth,
    worst: [...document.querySelectorAll('body *')]
      .filter((n) => n.getBoundingClientRect().right > window.innerWidth + 1)
      .slice(0, 2)
      .map((n) => `${n.tagName.toLowerCase()}.${String(n.className).slice(0, 36)}`),
  }))
  check(
    `${label} fits a 390px screen`,
    wide.scroll <= wide.client + 1,
    wide.worst.length ? wide.worst.join(', ') : `${wide.scroll}px`,
  )
}

const sidebarHidden = await page.evaluate(() => {
  const aside = document.querySelector('aside')
  return !aside || getComputedStyle(aside).display === 'none'
})
check('the desktop sidebar is out of the way on a phone', sidebarHidden)

await page.getByRole('button', { name: /menu/i }).click()
await page.waitForTimeout(400)
check(
  'the menu button opens the navigation',
  await page.getByRole('link', { name: 'My Lots' }).first().isVisible(),
)

const tapTargets = await page.evaluate(() =>
  [...document.querySelectorAll('a, button')]
    .filter((n) => {
      // The map library draws its own zoom controls at its own size. They are
      // not ours to style and not what this check is for.
      if (n.closest('.maplibregl-ctrl, .maplibregl-map, .gm-style')) return false
      const r = n.getBoundingClientRect()
      return r.width > 0 && r.height > 0 && r.height < 32
    })
    .slice(0, 4)
    .map((n) => `${(n.textContent ?? '').trim().slice(0, 20)}:${Math.round(n.getBoundingClientRect().height)}px`),
)
check('tap targets are finger-sized', tapTargets.length === 0, tapTargets.join(', '))

await page.screenshot({ path: 'browser-check-mobile.png', fullPage: false })
await page.setViewportSize({ width: 1440, height: 900 })
await page.waitForTimeout(600)

// --- does a transporter actually get told? ------------------------------
// A pooled vehicle fills over days, so the moment a matching request lands is
// the moment that matters. This is the one feature that fails silently if the
// alert never mounts, so drive it end to end rather than trusting it.
await page.getByRole('link', { name: 'Send to Market' }).click()
await page.waitForTimeout(2500)
await page.getByRole('button', { name: /send here by/i }).first().click()
await page.waitForURL('**/app/lots', { timeout: 6000 }).catch(() => {})
check('the farmer published a lot', page.url().includes('/app/lots'), page.url())

// Switch to a transporter in the same world.
await page.getByTitle('Switch account').click()
await page.waitForURL('**/accounts', { timeout: 6000 })
await page.getByRole('button', { name: /transporter/i }).first().click()
await page.getByPlaceholder('Your name').fill('Vikram Shinde')
await page.getByPlaceholder('+91 …').fill('+91 98220 41128')
const regoField = page.getByPlaceholder(/MH ?15/i).first()
if (await regoField.count()) await regoField.fill('MH15 AB 1234')
await page.getByRole('button', { name: /create account and continue/i }).click()
await page.waitForURL('**/app', { timeout: 10_000 })
check('the transporter is signed in', await page.getByText(/vikram/i).first().isVisible())

// No lane yet, so nothing should have fired.
await page.waitForTimeout(1200)
const alertsBeforeLane = await page.locator('[role="status"]').count()
check('no alert before a lane exists', alertsBeforeLane === 0, `${alertsBeforeLane} showing`)

await page.getByRole('link', { name: 'My Lanes' }).click()
await page.waitForURL('**/app/lanes', { timeout: 6000 })
await page.getByRole('button', { name: /add a lane/i }).first().click()
await page.waitForTimeout(500)
await page.getByRole('button', { name: /^add lane$/i }).click()
await page.waitForTimeout(2500)

const alerted = await page
  .locator('[role="status"]')
  .first()
  .waitFor({ state: 'visible', timeout: 8000 })
  .then(() => true)
  .catch(() => false)
check(
  'a new matching request pops up wherever the transporter is',
  alerted,
  alerted ? (await page.locator('[role="status"]').first().innerText()).replace(/\s+/g, ' ').slice(0, 90) : '',
)

const audio = await page.evaluate(() => {
  const Ctor = window.AudioContext || window.webkitAudioContext
  if (!Ctor) return 'no AudioContext in this browser'
  return 'ok'
})
check('the browser can play the alert chime', audio === 'ok', audio)

await page.screenshot({ path: 'browser-check-alert.png', fullPage: false })

// Back to a screen that has a map, for the screenshot below.
await page.getByRole('link', { name: 'Requests' }).click()
await page.waitForTimeout(800)
await page.getByTitle('Switch account').click()
await page.waitForURL('**/accounts', { timeout: 6000 })
await page.getByText(/ramesh pawar/i).first().click()
await page.waitForURL('**/app', { timeout: 8000 }).catch(() => {})
await page.getByRole('link', { name: 'Send to Market' }).click()
await page.waitForTimeout(3000)

check('no console errors', consoleErrors.length === 0, consoleErrors[0]?.slice(0, 200) ?? '')
check('no 404s', notFound.length === 0, notFound.slice(0, 3).join(' | '))
check('no failed requests', failedRequests.length === 0, failedRequests[0]?.slice(0, 200) ?? '')

await page.screenshot({ path: 'browser-check.png', fullPage: false })
console.log('\nscreenshots: browser-check.png, browser-check-map.png')
// The map is the part that has failed silently before, so photograph it on its
// own rather than trusting that a canvas exists.
const canvas = page.locator('canvas').first()
const hasCanvas = await canvas
  .waitFor({ state: 'visible', timeout: 8000 })
  .then(() => true)
  .catch(() => false)
let mapShot = Buffer.alloc(0)
if (hasCanvas) {
  await canvas.scrollIntoViewIfNeeded()
  await page.waitForTimeout(2500)
  mapShot = await canvas.screenshot({ path: 'browser-check-map.png' })
}

// A blank map is the failure that keeps coming back, and reading pixels out of
// a WebGL canvas gives a false negative once the drawing buffer is cleared. The
// composited screenshot does not lie: a flat single-colour image compresses to
// almost nothing, while a real map of roads and labels does not.
check(
  'the map is not blank',
  mapShot.length > 15000,
  `${(mapShot.length / 1024).toFixed(1)} KB of rendered map`,
)


await browser.close()
console.log(failures ? `\n${failures} checks failed` : '\nthe app works in a real browser')
process.exit(failures ? 1 : 0)
