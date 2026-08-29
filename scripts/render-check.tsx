/**
 * Renders every screen to a string and fails on a crash or an empty result.
 *
 * There is no browser in this environment, so this is how "no dead-end screens"
 * gets checked. It is not a substitute for looking at the app, but it catches
 * the class of bug that ends a demo: an undefined read on a screen nobody
 * clicked before the judges did.
 *
 * Screens are mounted directly rather than through `/app`, because Zustand
 * serves `getInitialState` as React's server snapshot: under renderToString the
 * session always looks signed out and the route guard would redirect every
 * page. The guard is three lines; the pages are where the crashes live.
 *
 * Effects do not run on the server, so what renders here is each screen's
 * first paint - which is exactly the state that has to hold up before any data
 * arrives.
 *
 * `npx tsx scripts/render-check.tsx`
 */
import { renderToString } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { createElement, type ComponentType } from 'react'
import { Landing } from '@/pages/Landing'
import { SignIn } from '@/pages/SignIn'
import { Dashboard } from '@/pages/Dashboard'
import { FarmPlanPage } from '@/pages/FarmPlan'
import { PlanTransport } from '@/pages/PlanTransport'
import { MyLots } from '@/pages/MyLots'
import { Tracking } from '@/pages/Tracking'
import { EquipmentMarketplace } from '@/pages/EquipmentMarketplace'
import { EquipmentDetail } from '@/pages/EquipmentDetail'
import { TransporterBoard } from '@/pages/TransporterBoard'
import { OwnerDashboard } from '@/pages/OwnerDashboard'
import { AdminDashboard } from '@/pages/AdminDashboard'

interface Screen {
  name: string
  component: ComponentType
  /** Route pattern and entry, for screens that read params. */
  path?: string
  entry?: string
  expect: string
}

const SCREENS: Screen[] = [
  { name: 'Landing', component: Landing, expect: 'what you keep' },
  { name: 'Sign in', component: SignIn, expect: 'Choose a role' },
  { name: 'Farmer dashboard', component: Dashboard, expect: 'Good morning' },
  { name: 'Farm plan', component: FarmPlanPage, expect: 'Farm Plan' },
  { name: 'Smart transport', component: PlanTransport, expect: 'Smart Transport' },
  { name: 'My lots', component: MyLots, expect: 'My Lots' },
  { name: 'Tracking (nothing booked)', component: Tracking, expect: 'Live Tracking' },
  { name: 'Equipment marketplace', component: EquipmentMarketplace, expect: 'Equipment Sharing' },
  {
    name: 'Equipment detail',
    component: EquipmentDetail,
    path: '/app/equipment/:listingId',
    entry: '/app/equipment/listing-1-1',
    expect: 'All machinery',
  },
  { name: 'Transporter board', component: TransporterBoard, expect: 'Jobs board' },
  { name: 'Owner dashboard', component: OwnerDashboard, expect: 'My Equipment' },
  { name: 'Admin dashboard', component: AdminDashboard, expect: 'Platform' },
]

let failures = 0

for (const screen of SCREENS) {
  const path = screen.path ?? '/'
  const entry = screen.entry ?? '/'
  try {
    const html = renderToString(
      createElement(
        MemoryRouter,
        { initialEntries: [entry] },
        createElement(
          Routes,
          null,
          createElement(Route, { path, element: createElement(screen.component) }),
        ),
      ),
    )
    if (!html.includes(screen.expect)) {
      failures++
      console.log(`FAIL  ${screen.name} — no ${JSON.stringify(screen.expect)} in ${html.length} chars`)
    } else {
      console.log(`ok    ${screen.name} (${html.length} chars)`)
    }
  } catch (e) {
    failures++
    console.log(`CRASH ${screen.name}`)
    console.log(`      ${e instanceof Error ? e.message : String(e)}`)
  }
}

console.log()
console.log(
  failures ? `${failures} of ${SCREENS.length} screens failed` : `all ${SCREENS.length} screens render`,
)
process.exit(failures ? 1 : 0)
