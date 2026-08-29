import type { Field, HarvestLot, Party } from '@/types/domain'
import { getState, mutate, respond, world } from './db'
import { cropById } from '@/data/crops'

export interface CreateLotInput {
  fieldId: string
  weightKg: number
  harvestOn: string
}

export const farmService = {
  async me(): Promise<Party> {
    return respond(world.you, 80)
  },

  async myFields(): Promise<Field[]> {
    return respond(world.fields.filter((f) => f.farmerId === world.you.id))
  },

  async myLots(): Promise<HarvestLot[]> {
    return respond(getState().lots.filter((l) => l.farmerId === world.you.id))
  },

  async lot(id: string): Promise<HarvestLot | null> {
    return respond(getState().lots.find((l) => l.id === id) ?? null, 80)
  },

  async createLot(input: CreateLotInput): Promise<HarvestLot> {
    const field = world.fields.find((f) => f.id === input.fieldId)
    if (!field) throw new Error(`No field ${input.fieldId}`)
    const lot: HarvestLot = {
      id: `lot-${Date.now()}`,
      farmerId: world.you.id,
      fieldId: field.id,
      cropId: field.cropId,
      weightKg: input.weightKg,
      harvestOn: input.harvestOn,
      pickup: field.place,
      status: 'planned',
    }
    mutate((d) => {
      d.lots.unshift(lot)
    })
    return respond(lot, 300)
  },

  async setLotStatus(id: string, status: HarvestLot['status']): Promise<void> {
    mutate((d) => {
      const lot = d.lots.find((l) => l.id === id)
      if (lot) lot.status = status
    })
    return respond(undefined, 60)
  },

  /** The crop record for a lot, resolved through the field. */
  cropForLot(lot: HarvestLot) {
    return cropById(lot.cropId)
  },
}
