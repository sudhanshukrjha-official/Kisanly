import type { EquipmentBooking, HarvestLot, Trip } from '@/types/domain'
import {
  ALL_FIELDS,
  EQUIPMENT_REQUESTS,
  LISTINGS,
  PARTY_BY_ID,
  RETURN_LOADS,
  TRANSPORT_POOL,
  VEHICLES,
  YOU,
  YOUR_LOT,
} from '@/data/seed'

/**
 * The store behind the service layer.
 *
 * There is no server (docs/adr/0002). Seeded records are immutable and live in
 * src/data; anything the user creates lands here and is mirrored to
 * localStorage, so a booking survives a reload mid-demo. Two tabs stay in step
 * through the storage event, which is how the farmer and transporter views can
 * be shown side by side.
 */

const STORAGE_KEY = 'farmapp.session.v1'

export interface MutableState {
  lots: HarvestLot[]
  bookings: EquipmentBooking[]
  trips: Trip[]
  soldLotIds: string[]
}

const empty: MutableState = { lots: [YOUR_LOT], bookings: [], trips: [], soldLotIds: [] }

function load(): MutableState {
  if (typeof window === 'undefined') return structuredClone(empty)
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return structuredClone(empty)
    const parsed = JSON.parse(raw) as MutableState
    // A stored session from an older shape is worse than no stored session.
    if (!Array.isArray(parsed.lots) || !parsed.lots.length) return structuredClone(empty)
    return parsed
  } catch {
    return structuredClone(empty)
  }
}

let state: MutableState = load()

const listeners = new Set<() => void>()

function persist() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // A private window with storage blocked still runs the demo, just without memory.
  }
}

export function getState(): MutableState {
  return state
}

export function mutate(fn: (draft: MutableState) => void) {
  const next = structuredClone(state)
  fn(next)
  state = next
  persist()
  listeners.forEach((l) => l())
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function resetSession() {
  state = structuredClone(empty)
  persist()
  listeners.forEach((l) => l())
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== STORAGE_KEY || !e.newValue) return
    try {
      state = JSON.parse(e.newValue) as MutableState
      listeners.forEach((l) => l())
    } catch {
      // Ignore a partial write from the other tab.
    }
  })
}

// Read-only seeded world, re-exported so services never reach into src/data twice.
export const world = {
  you: YOU,
  parties: PARTY_BY_ID,
  fields: ALL_FIELDS,
  pool: TRANSPORT_POOL,
  vehicles: VEHICLES,
  listings: LISTINGS,
  equipmentRequests: EQUIPMENT_REQUESTS,
  returnLoads: RETURN_LOADS,
}

/**
 * Every service call goes through this. The delay is small but real: the
 * signatures have to behave like a network so that swapping them for fetch is
 * mechanical rather than a rewrite (docs/adr/0002).
 */
export function respond<T>(value: T, ms = 220): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms))
}
