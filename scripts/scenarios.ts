/**
 * Runs the product's central claim against the real snapshot: is there a case
 * where the highest published price is NOT the best mandi once the trip and the
 * spoilage are paid for? If this ever prints "price always wins", the pitch
 * needs rewriting, not the code.
 */
import { PARTY_BY_ID, TRANSPORT_POOL, VEHICLES, YOUR_LOT } from '@/data/seed'
import { CROPS } from '@/data/crops'
import { tradableCommodities } from '@/data/prices'
import { rankMandis } from '@/engine/recommend'
import type { TransportRequest } from '@/types/domain'

const comparable = new Set(tradableCommodities())

for (const crop of CROPS.filter((c) => comparable.has(c.commodity))) {
  for (const hour of [6, 14]) {
    const lot = { ...YOUR_LOT, cropId: crop.id }
    const request: TransportRequest = {
      id: 'scenario',
      lotId: lot.id,
      farmerId: lot.farmerId,
      cropId: crop.id,
      weightKg: lot.weightKg,
      pickup: lot.pickup,
      windowStart: new Date(`2026-08-30T${String(hour).padStart(2, '0')}:00:00+05:30`).toISOString(),
      windowEnd: new Date(`2026-08-30T${String(hour + 4).padStart(2, '0')}:00:00+05:30`).toISOString(),
      status: 'open',
    }
    const ranked = rankMandis({
      lot,
      crop,
      request,
      pool: TRANSPORT_POOL,
      vehicles: VEHICLES,
      partiesById: PARTY_BY_ID,
      dispatchHour: hour,
    })
    if (ranked.length < 2) continue

    const best = ranked[0]
    const dearest = [...ranked].sort((a, b) => b.price.pricePerKg - a.price.pricePerKg)[0]
    const diverges = best.mandi.id !== dearest.mandi.id

    console.log(
      [
        crop.label.padEnd(14),
        `${String(hour).padStart(2)}:00`,
        `${ranked.length} mandis`.padStart(9),
        `best ${best.mandi.label} ₹${best.price.pricePerKg.toFixed(2)}`.padEnd(34),
        diverges
          ? `PRICE LEADER ${dearest.mandi.label} ₹${dearest.price.pricePerKg.toFixed(2)} loses by ₹${Math.round(best.netRealization - dearest.netRealization)}`
          : 'price leader also wins',
        `spoil ${(best.spoilage.spoilage * 100).toFixed(1)}%`,
        `pool ${best.aggregation.partners.length}`,
      ].join('  '),
    )
  }
}
