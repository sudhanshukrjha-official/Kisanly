/**
 * Mounts the real app in a real DOM and clicks things.
 *
 * The render check proves a screen paints; it cannot prove the screen responds.
 * This one mounts through the router, waits for effects, and drives the actual
 * buttons - which is the only way to catch a wedged main thread, a handler that
 * never attached, or an overlay eating clicks.
 *
 * `npx tsx scripts/click-check.tsx`
 */
import { JSDOM } from 'jsdom'

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
  url: 'http://localhost/',
  pretendToBeVisual: true,
})

const store = new Map<string, string>()
const localStorageShim = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, String(v)),
  removeItem: (k: string) => void store.delete(k),
  clear: () => store.clear(),
  key: (i: number) => [...store.keys()][i] ?? null,
  get length() {
    return store.size
  },
}

const g = globalThis as unknown as Record<string, unknown>
g.window = dom.window
g.document = dom.window.document
// Node 24 defines `navigator` as a getter-only global.
Object.defineProperty(globalThis, 'navigator', {
  value: dom.window.navigator,
  configurable: true,
})
g.HTMLElement = dom.window.HTMLElement
g.Element = dom.window.Element
g.Node = dom.window.Node
g.Event = dom.window.Event
g.MouseEvent = dom.window.MouseEvent
g.getComputedStyle = dom.window.getComputedStyle
g.requestAnimationFrame = (cb: FrameRequestCallback) => setTimeout(() => cb(Date.now()), 16)
g.cancelAnimationFrame = (id: number) => clearTimeout(id)
Object.defineProperty(dom.window, 'localStorage', { value: localStorageShim, configurable: true })
g.localStorage = localStorageShim
g.IS_REACT_ACT_ENVIRONMENT = false

// Imported after the DOM exists, because modules read `window` at load time.
const { createElement, StrictMode } = await import('react')
const { createRoot } = await import('react-dom/client')
const { MemoryRouter } = await import('react-router-dom')
const { App } = await import('@/App')
const { accountService } = await import('@/services/accounts')
const { farmService } = await import('@/services/farm')
const { useSession } = await import('@/store/session')
const { VILLAGES } = await import('@/data/geography')

let failures = 0
const errors: string[] = []

/**
 * Noise this harness creates rather than finds.
 *
 * `not wrapped in act` is React telling us about our own synchronous clicking.
 *
 * The `.css` import is the map library's stylesheet: Vite handles it, plain
 * Node has no idea what a stylesheet is, so the map chunk cannot load here at
 * all. That is a fact about this harness, not about the app - the browser check
 * loads the same screen with no console errors and photographs the rendered
 * map. What matters in jsdom is that the failure stays inside the map panel,
 * and the navigation checks above are what prove it does.
 */
const HARNESS_NOISE = [/not wrapped in act/, /Unknown file extension "\.css"/]

const isNoise = (text: string) =>
  HARNESS_NOISE.some((p) => p.test(text)) ||
  // React's own notice about the boundary above having caught it. Scoped to the
  // map panel: a boundary catching anything else is a real finding.
  (/The above error occurred in one of your React components/.test(text) && /MapPanel/.test(text))

dom.window.addEventListener('error', (e: ErrorEvent) => {
  if (!isNoise(String(e.message))) errors.push(String(e.message))
})
const originalError = console.error
console.error = (...args: unknown[]) => {
  const text = args.map(String).join(' ')
  // React logs render-phase crashes here before rethrowing.
  if (!isNoise(text)) errors.push(text)
  originalError(...args)
}

function check(label: string, condition: boolean, detail = '') {
  if (condition) console.log(`ok    ${label}${detail ? ` — ${detail}` : ''}`)
  else {
    failures++
    console.log(`FAIL  ${label}${detail ? ` — ${detail}` : ''}`)
  }
}

const settle = (ms = 400) => new Promise((r) => setTimeout(r, ms))

// A farmer with one lot, so the dashboard has something to draw.
const niphad = VILLAGES.find((v) => v.name === 'Niphad')!
const farmer = await accountService.register({
  name: 'Ramesh Pawar',
  phone: '+91 98220 41125',
  role: 'farmer',
  villageName: niphad.name,
  place: niphad,
})
await farmService.createLot({
  farmerId: farmer.id,
  cropId: 'onion',
  weightKg: 600,
  harvestOn: new Date().toISOString().slice(0, 10),
  pickup: niphad,
})
useSession.setState({ accountId: farmer.id })

const root = createRoot(dom.window.document.getElementById('root')!)
// StrictMode, exactly as main.tsx mounts it: it double-invokes effects, which
// is where a subscribe/unsubscribe bug would show up and nowhere else.
root.render(
  createElement(
    StrictMode,
    null,
    createElement(MemoryRouter, { initialEntries: ['/app'] }, createElement(App)),
  ),
)

await settle(900)

const doc = dom.window.document
const text = () => doc.body.textContent ?? ''

check('dashboard painted', text().includes('Ramesh'), text().slice(0, 60).trim())

const buttons = [...doc.querySelectorAll('button')]
const links = [...doc.querySelectorAll('a')]
check('buttons are in the DOM', buttons.length > 0, `${buttons.length} buttons, ${links.length} links`)

// React attaches a listener container to the root; without it nothing responds.
const hasReactRoot = Object.keys(doc.getElementById('root') ?? {}).some((k) =>
  k.startsWith('__react'),
)
check('React attached to the root container', hasReactRoot)

// Anything painted over the whole viewport eats every click.
const blockers = [...doc.querySelectorAll('*')].filter((el) => {
  const style = dom.window.getComputedStyle(el as Element)
  if (style.position !== 'fixed' && style.position !== 'absolute') return false
  if (style.pointerEvents === 'none') return false
  const cls = (el as Element).className
  return typeof cls === 'string' && cls.includes('inset-0')
})
check('nothing covers the page', blockers.length === 0, `${blockers.length} full-bleed overlays`)

// Now actually click. Navigation is the cheapest observable effect.
const navLink = links.find((a) => (a.textContent ?? '').includes('My Lots'))
check('sidebar link rendered', Boolean(navLink))

if (navLink) {
  navLink.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, cancelable: true }))
  await settle(500)
  check('clicking a nav link navigates', text().includes('A lot is one crop'), text().slice(0, 50).trim())
}

const addButton = [...doc.querySelectorAll('button')].find((b) =>
  (b.textContent ?? '').includes('Add a lot'),
)
check('button rendered', Boolean(addButton))

if (addButton) {
  addButton.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, cancelable: true }))
  await settle(400)
  check('clicking a button opens the form', text().includes('What you have, how much'))
}

// Walk the rest of the farmer's screens, since a crash on any of them would
// look from the dashboard like the app had stopped responding.
for (const label of ['Send to Market', 'Equipment', 'Trips', 'Dashboard']) {
  const link = [...doc.querySelectorAll('a')].find((a) => (a.textContent ?? '').trim() === label)
  if (!link) {
    check(`nav link: ${label}`, false)
    continue
  }
  link.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true, cancelable: true }))
  await settle(450)
  check(`navigates to ${label}`, (doc.body.textContent ?? '').includes(label))
}

check('no runtime errors', errors.length === 0, errors[0]?.slice(0, 200) ?? '')

console.log()
console.log(failures ? `${failures} checks failed` : 'the dashboard responds to clicks')
process.exit(failures ? 1 : 0)
