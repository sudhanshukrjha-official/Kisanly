import type { HarvestLot } from '@/types/domain'
import { getWorld, id, mutate, now, respond } from './db'

export interface CreateLotInput {
  farmerId: string
  cropId: string
  weightKg: number
  harvestOn: string
  pickup: HarvestLot['pickup']
}

export const farmService = {
  async lotsOf(farmerId: string): Promise<HarvestLot[]> {
    return respond(
      getWorld()
        .lots.filter((l) => l.farmerId === farmerId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    )
  },

  async lot(lotId: string): Promise<HarvestLot | null> {
    return respond(getWorld().lots.find((l) => l.id === lotId) ?? null, 60)
  },

  async createLot(input: CreateLotInput): Promise<HarvestLot> {
    if (!(input.weightKg > 0)) throw new Error('Enter a quantity')
    if (!input.harvestOn) throw new Error('Choose a harvest date')

    return mutate((draft) => {
      const lot: HarvestLot = {
        id: id('lot'),
        farmerId: input.farmerId,
        cropId: input.cropId,
        weightKg: Math.round(input.weightKg),
        harvestOn: input.harvestOn,
        pickup: input.pickup,
        status: 'planned',
        createdAt: now(),
      }
      draft.lots.unshift(lot)
      return lot
    })
  },

  async deleteLot(lotId: string): Promise<void> {
    mutate((draft) => {
      const lot = draft.lots.find((l) => l.id === lotId)
      if (!lot || lot.status === 'booked' || lot.status === 'in-transit') return
      draft.lots = draft.lots.filter((l) => l.id !== lotId)
      draft.requests = draft.requests.filter((r) => r.lotId !== lotId)
    })
    return respond(undefined, 80)
  },
}
