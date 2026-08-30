import type {
  Account,
  EquipmentBooking,
  EquipmentListing,
  EquipmentRequest,
  HarvestLot,
  Lane,
  TransportRequest,
  Trip,
  Vehicle,
} from '@/types/domain'

/**
 * The store behind the service layer.
 *
 * There is no server (docs/adr/0002). The app starts genuinely empty - no
 * farmers, no lots, no vehicles, no listings - and everything in it was put
 * there by somebody using it (docs/adr/0005). State is mirrored to
 * localStorage, so a booking survives a reload mid-demo, and every account
 * created on this device shares one world: that is how a farmer's lot becomes
 * visible to a transporter and how a loading truck becomes visible to the
 * farmer down the road.
 *
 * Two tabs stay in step through the storage event, so the farmer and the
 * transporter can be shown side by side on one machine.
 */

/**
 * The storage prefix predates the rename to Kisanly and stays that way on
 * purpose. These keys are the only copy of a user's accounts, lots, lanes and
 * trips - there is no server behind them (docs/adr/0002) - so renaming the
 * prefix would not migrate that data, it would orphan it. A rebrand is not
 * worth wiping every device that has used the app.
 */
const STORAGE_KEY = 'farmapp.world.v3'

export interface World {
  accounts: Account[]
  lots: HarvestLot[]
  vehicles: Vehicle[]
  lanes: Lane[]
  requests: TransportRequest[]
  trips: Trip[]
  listings: EquipmentListing[]
  equipmentBookings: EquipmentBooking[]
  equipmentRequests: EquipmentRequest[]
  /**
   * The demo clock, in milliseconds ahead of real time.
   *
   * A pool fills over two or three days (docs/adr/0007) and that cannot be
   * watched in real time. Every timestamp in the app already goes through
   * `now()`, so one offset moves the whole world at once. It lives in the
   * world rather than in a component so both tabs advance together, and the
   * interface labels it as a demo control rather than hiding it.
   */
  clockOffsetMs: number
}

const empty: World = {
  accounts: [],
  lots: [],
  vehicles: [],
  lanes: [],
  requests: [],
  trips: [],
  listings: [],
  equipmentBookings: [],
  equipmentRequests: [],
  clockOffsetMs: 0,
}

/**
 * Keys written by earlier builds of the app. Left behind they do nothing useful
 * and confuse anyone inspecting storage while debugging, so they go on load.
 * `world.v2` held quotes and join requests, which no longer exist
 * (docs/adr/0006, docs/adr/0007) and cannot be migrated into anything.
 */
const RETIRED_KEYS = ['farmapp.session.v1', 'farmapp.session.role', 'farmapp.world.v2']

function clearRetiredKeys() {
  if (typeof window === 'undefined') return
  try {
    for (const key of RETIRED_KEYS) window.localStorage.removeItem(key)
  } catch {
    // Storage blocked; nothing to clean up.
  }
}

function load(): World {
  if (typeof window === 'undefined') return structuredClone(empty)
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return structuredClone(empty)
    const parsed = JSON.parse(raw) as Partial<World>
    // Fill in any slice an older session did not have, rather than throwing away
    // everything because one key is missing.
    return { ...structuredClone(empty), ...parsed }
  } catch {
    return structuredClone(empty)
  }
}

clearRetiredKeys()
let state: World = load()
const listeners = new Set<() => void>()

function persist() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // A private window with storage blocked still runs, just without memory.
  }
}

export function getWorld(): World {
  return state
}

export function mutate<T>(fn: (draft: World) => T): T {
  const next = structuredClone(state)
  const result = fn(next)
  state = next
  persist()
  listeners.forEach((l) => l())
  return result
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Wipes everything anybody created on this device, and resets the clock. */
export function resetWorld() {
  state = structuredClone(empty)
  persist()
  listeners.forEach((l) => l())
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== STORAGE_KEY || !e.newValue) return
    try {
      state = JSON.parse(e.newValue) as World
      listeners.forEach((l) => l())
    } catch {
      // Ignore a partial write from the other tab.
    }
  })
}

export function accountsById(): Map<string, Account> {
  return new Map(state.accounts.map((a) => [a.id, a]))
}

export function id(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
}

// ------------------------------------------------------------------ the clock

/** Real time plus whatever the demo clock has been advanced by. */
export function currentDate(): Date {
  return new Date(Date.now() + state.clockOffsetMs)
}

export function now(): string {
  return currentDate().toISOString()
}

/** Move the whole world forward. A demo control, and labelled as one. */
export function advanceDays(days: number) {
  mutate((w) => {
    w.clockOffsetMs += days * 24 * 60 * 60 * 1000
  })
}

export function resetClock() {
  mutate((w) => {
    w.clockOffsetMs = 0
  })
}

export function clockOffsetDays(): number {
  return state.clockOffsetMs / (24 * 60 * 60 * 1000)
}

/** Days from now until an ISO timestamp, negative once it has passed. */
export function daysUntil(iso: string): number {
  return (new Date(iso).getTime() - currentDate().getTime()) / (24 * 60 * 60 * 1000)
}

export function addDays(iso: string, days: number): string {
  return new Date(new Date(iso).getTime() + days * 24 * 60 * 60 * 1000).toISOString()
}

/**
 * Every service call goes through this. The delay is small but real: the
 * signatures have to behave like a network so that swapping them for fetch is
 * mechanical rather than a rewrite (docs/adr/0002).
 */
export function respond<T>(value: T, ms = 180): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms))
}
