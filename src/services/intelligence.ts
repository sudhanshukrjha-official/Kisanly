import type { FarmPlan, HarvestLot } from '@/types/domain'
import { cropById } from '@/data/crops'
import { respond, world } from './db'
import { transportService } from './transport'
import { equipmentService } from './equipment'

/**
 * The screen where the modules stop being separate.
 *
 * A Farm Plan is not a new calculation - it is the transport recommendation, the
 * spoilage assessment and the equipment match for one HarvestLot, put in the
 * order the farmer will actually do them, with the money carried through.
 */
export const intelligenceService = {
  async planFor(lot: HarvestLot, dispatchHour = 6): Promise<FarmPlan | null> {
    const crop = cropById(lot.cropId)
    const candidates = await transportService.planFor(lot, dispatchHour)
    if (!candidates.length) return respond(null)

    const [recommendation, ...alternatives] = candidates

    const harvestDate = lot.harvestOn
    const equipment = await equipmentService.search({
      category: 'tractor',
      place: lot.pickup,
      date: harvestDate,
      hours: 3,
      needsOperator: true,
      needsTransport: false,
    })

    const dispatch = new Date(lot.harvestOn)
    dispatch.setHours(dispatchHour, 0, 0, 0)
    const collected = new Date(dispatch.getTime() + recommendation.route.durationMin * 0.45 * 60000)
    const arrival = new Date(dispatch.getTime() + recommendation.route.durationMin * 60000)
    const sale = new Date(arrival.getTime() + 75 * 60000)
    const harvestStart = new Date(dispatch.getTime() - 90 * 60000)

    const byPrice = [...candidates].sort((a, b) => b.price.pricePerKg - a.price.pricePerKg)
    const highestPrice = byPrice[0]

    const steps = [
      {
        at: harvestStart.toISOString(),
        title: 'Harvest',
        detail: equipment[0]
          ? `${equipment[0].listing.brand} ${equipment[0].listing.name}, ${equipment[0].distanceKm.toFixed(1)} km away`
          : 'Manual harvest',
      },
      {
        at: dispatch.toISOString(),
        title: 'Pickup',
        detail: `${recommendation.vehicle.label} at ${lot.pickup.name}`,
      },
      {
        at: collected.toISOString(),
        title: recommendation.aggregation.partners.length ? 'Pooled lots collected' : 'On the road',
        detail: recommendation.aggregation.partners.length
          ? `${recommendation.aggregation.partners.length} nearby farmers, ${Math.round(recommendation.aggregation.totalWeightKg)} kg on board`
          : 'Direct run, no pooling partners in your window',
      },
      {
        at: arrival.toISOString(),
        title: `Arrive ${recommendation.mandi.label}`,
        detail: `${recommendation.route.distanceKm.toFixed(0)} km, spoilage ${(recommendation.spoilage.spoilage * 100).toFixed(1)}%`,
      },
      {
        at: sale.toISOString(),
        title: 'Sale',
        detail: `At ₹${recommendation.price.pricePerKg.toFixed(2)}/kg published today`,
      },
    ]

    const plan: FarmPlan = {
      lot,
      crop,
      steps,
      recommendation,
      alternatives,
      equipment: equipment[0] ?? null,
      grossRevenue: recommendation.grossRevenue,
      netRealization: recommendation.netRealization,
      savingVsSolo: recommendation.transportCostSolo - recommendation.transportCost,
      savingVsHighestPrice:
        highestPrice.mandi.id === recommendation.mandi.id
          ? 0
          : recommendation.netRealization - highestPrice.netRealization,
    }
    return respond(plan, 200)
  },

  /** Numbers for the admin view, computed from the same world everything else uses. */
  async platformStats() {
    const farmers = [...world.parties.values()].filter((p) => p.role === 'farmer')
    const owners = [...world.parties.values()].filter((p) => p.role === 'owner')
    const transporters = [...world.parties.values()].filter((p) => p.role === 'transporter')
    return respond({
      farmers: farmers.length,
      owners: owners.length,
      transporters: transporters.length,
      listings: world.listings.length,
      openRequests: world.pool.filter((r) => r.status === 'open').length,
      openEquipmentRequests: world.equipmentRequests.filter((r) => r.status === 'open').length,
      vehicles: world.vehicles.length,
    })
  },
}
