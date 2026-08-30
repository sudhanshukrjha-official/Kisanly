import type { Account, Role, Vehicle, VehicleKind } from '@/types/domain'
import { getWorld, id, mutate, now, respond } from './db'
import { vehicleClass } from '@/data/vehicles'

export interface RegisterInput {
  name: string
  phone: string
  role: Role
  villageName: string
  place: { lat: number; lng: number; name: string; taluka?: string; district: string }
  /** Transporters register a vehicle at the same time; a lane without one is nothing. */
  vehicle?: { kind: VehicleKind; registration: string; capacityKg?: number }
}

export const accountService = {
  async all(): Promise<Account[]> {
    return respond(getWorld().accounts)
  },

  async get(accountId: string): Promise<Account | null> {
    return respond(getWorld().accounts.find((a) => a.id === accountId) ?? null, 60)
  },

  /**
   * Registration. No password, because there is nothing to authenticate
   * against - see docs/adr/0005. A phone number must be unique so two people
   * on the same device cannot be confused for each other.
   */
  async register(input: RegisterInput): Promise<Account> {
    const phone = input.phone.trim()
    const name = input.name.trim()
    if (name.length < 2) throw new Error('Please enter a name')
    if (!/^[0-9+\s-]{6,}$/.test(phone)) throw new Error('Please enter a phone number')
    if (getWorld().accounts.some((a) => a.phone === phone && a.role === input.role)) {
      throw new Error('An account with that phone number already exists for this role')
    }
    if (input.role === 'transporter' && !input.vehicle?.registration.trim()) {
      throw new Error('A transporter needs a vehicle registration')
    }

    return mutate((draft) => {
      const account: Account = {
        id: id('acct'),
        name,
        phone,
        role: input.role,
        place: { ...input.place, name: input.villageName },
        createdAt: now(),
        verified: false,
        completedTrips: 0,
        ratingTotal: 0,
        ratingCount: 0,
      }
      draft.accounts.push(account)

      if (input.role === 'transporter' && input.vehicle) {
        const vc = vehicleClass(input.vehicle.kind)
        const vehicle: Vehicle = {
          id: id('veh'),
          transporterId: account.id,
          kind: vc.kind,
          label: vc.label,
          registration: input.vehicle.registration.trim().toUpperCase(),
          capacityKg: input.vehicle.capacityKg ?? vc.capacityKg,
          refrigerated: vc.refrigerated,
          createdAt: now(),
        }
        draft.vehicles.push(vehicle)
      }

      return account
    })
  },

  async vehiclesOf(transporterId: string): Promise<Vehicle[]> {
    return respond(getWorld().vehicles.filter((v) => v.transporterId === transporterId))
  },

  async addVehicle(
    transporterId: string,
    input: { kind: VehicleKind; registration: string; capacityKg?: number },
  ): Promise<Vehicle> {
    if (!input.registration.trim()) throw new Error('A vehicle needs a registration')
    return mutate((draft) => {
      const vc = vehicleClass(input.kind)
      const vehicle: Vehicle = {
        id: id('veh'),
        transporterId,
        kind: vc.kind,
        label: vc.label,
        registration: input.registration.trim().toUpperCase(),
        capacityKg: input.capacityKg ?? vc.capacityKg,
        refrigerated: vc.refrigerated,
        createdAt: now(),
      }
      draft.vehicles.push(vehicle)
      return vehicle
    })
  },
}
