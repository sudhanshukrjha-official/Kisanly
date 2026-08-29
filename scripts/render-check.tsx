/**
 * Renders every screen to a string and fails on a crash or an empty result.
 *
 * There is no browser in this environment, so this is how "no dead-end screens"
 * gets checked. It catches the class of bug that ends a demo: an undefined read
 * on a screen nobody clicked before the judges did.
 *
 * Screens are mounted directly rather than through `/app`, because Zustand
 * serves `getInitialState` as React's server snapshot: under renderToString the
 * session always looks signed out and the route guard would redirect every
 * page. The guard is three lines; the pages are where the crashes live.
 *
 * Effects do not run on the server, so what renders here is each screen's first
 * paint against an empty world - which, now that the app genuinely starts
 * empty, is exactly the state a new user meets.
 *
 * `npx tsx scripts/render-check.tsx`
 */
import { renderToString } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { createElement, type ComponentType } from 'react'
import { Landing } from '@/pages/Landing'
import { Accounts } from '@/pages/Accounts'
import { Dashboard } from '@/pages/Dashboard'
import { MyLots } from '@/pages/MyLots'
import { MandiCompare } from '@/pages/MandiCompare'
import { NearbyTrucks } from '@/pages/NearbyTrucks'
import { Trips } from '@/pages/Trips'
import { OpenLots } from '@/pages/OpenLots'
import { EquipmentSearch, MyMachines } from '@/pages/Equipment'
import { Platform } from '@/pages/Platform'

interface Screen {
  name: string
  component: ComponentType
  path?: string
  entry?: string
  expect: string
}

const SCREENS: Screen[] = [
  { name: 'Landing', component: Landing, expect: 'what you keep' },
  { name: 'Accounts', component: Accounts, expect: 'Create the first account' },
  { name: 'Dashboard', component: Dashboard, expect: 'Dashboard' },
  { name: 'My lots', component: MyLots, expect: 'My Lots' },
  { name: 'Compare mandis', component: MandiCompare, expect: 'Compare Mandis' },
  { name: 'Trucks near me', component: NearbyTrucks, expect: 'Trucks Near Me' },
  { name: 'Trips', component: Trips, expect: 'Trips' },
  { name: 'Open lots (transporter)', component: OpenLots, expect: 'Open Lots' },
  { name: 'Equipment search', component: EquipmentSearch, expect: 'Equipment' },
  { name: 'My machines (owner)', component: MyMachines, expect: 'My Machines' },
  { name: 'Platform', component: Platform, expect: 'Platform' },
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
