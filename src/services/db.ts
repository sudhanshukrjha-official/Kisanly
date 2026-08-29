import type {
  Account,
  EquipmentBooking,
  EquipmentListing,
  EquipmentRequest,
  HarvestLot,
  JoinRequest,
  Quote,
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
 * visible to a transporter and how a booked truck becomes visible to the
 * farmer down the road.
 *
 * Two tabs stay in step through the storage event, so the farmer and the
 * transporter can be shown side by side on one machine.
 */

const STORAGE_KEY = 'farmapp.world.v2'

export interface World {
  accounts: Account[]
  lots: HarvestLot[]
  vehicles: Vehicle[]
  requests: TransportRequest[]
  quotes: Quote[]
  trips: Trip[]
  joinRequests: JoinRequest[]
  listings: EquipmentListing[]
  equipmentBookings: EquipmentBooking[]
  equipmentRequests: EquipmentRequest[]
}

const empty: World = {
  accounts: [],
  lots: [],
  vehicles: [],
  requests: [],
  quotes: [],
  trips: [],
  joinRequests: [],
  listings: [],
  equipmentBookings: [],
  equipmentRequests: [],
}

/**
 * Keys written by earlier builds of the app. Left behind they do nothing useful
 * and confuse anyone inspecting storage while debugging, so they go on load.
 */
const RETIRED_KEYS = ['farmapp.session.v1', 'farmapp.session.role']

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
    // Fill in any slice a older session did not have, rather than throwing away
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

/** Wipes everything anybody created on this device. */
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

export function now(): string {
  return new Date().toISOString()
}

/**
 * Every service call goes through this. The delay is small but real: the
 * signatures have to behave like a network so that swapping them for fetch is
 * mechanical rather than a rewrite (docs/adr/0002).
 */
export function respond<T>(value: T, ms = 180): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms))
}
