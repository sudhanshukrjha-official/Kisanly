import { useMemo, useState } from 'react'
import { Repeat, Truck } from 'lucide-react'
import { PageHeader } from '@/layouts/AppShell'
import { Badge, Button, Card, CardHeader, Provenance, Stat } from '@/components/ui'
import { MapPanel, placeMarker } from '@/components/MapPanel'
import { useLiveAsync } from '@/hooks/useAsync'
import { transportService } from '@/services/transport'
import { toast } from '@/components/Toaster'
import { PARTY_BY_ID, VEHICLES } from '@/data/seed'
import { MANDIS } from '@/data/geography'
import { cropById } from '@/data/crops'
import { optimiseRoute, roadDistanceKm } from '@/engine/geo'
import { vehicleCost } from '@/engine/aggregation'
import { clockTime, duration, km, rupees, weight } from '@/lib/utils'

/**
 * The other end of what the farmer books. The jobs here are the same open
 * Transport Requests the aggregation engine pools from, grouped by proximity so
 * a transporter sees a day's work rather than one lot at a time.
 */
export function TransporterBoard() {
  const vehicle = VEHICLES[1]
  const transporter = PARTY_BY_ID.get(vehicle.transporterId)!
  const { data: open } = useLiveAsync(() => transportService.openRequests(), [])
  const { data: returnLoads } = useLiveAsync(() => transportService.returnLoads(), [])
  const [accepted, setAccepted] = useState<string | null>(null)

  const jobs = useMemo(() => {
    if (!open) return []
    const near = open
      .map((r) => ({ request: r, distanceKm: roadDistanceKm(vehicle.place, r.pickup) }))
      .filter((j) => j.distanceKm < 30 && j.request.weightKg <= vehicle.capacityKg)
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, 24)

    // Group nearby pickups into one run, the way the farmer side pools them.
    const runs: { anchor: (typeof near)[number]; partners: typeof near }[] = []
    const used = new Set<string>()
    for (const anchor of near) {
      if (used.has(anchor.request.id)) continue
      used.add(anchor.request.id)

      const partners: typeof near = []
      let load = anchor.request.weightKg
      for (const other of near) {
        if (used.has(other.request.id)) continue
        if (roadDistanceKm(anchor.request.pickup, other.request.pickup) > 12) continue
        if (load + other.request.weightKg > vehicle.capacityKg) continue
        partners.push(other)
        load += other.request.weightKg
        used.add(other.request.id)
      }

      runs.push({ anchor, partners })
      if (runs.length >= 5) break
    }
    return runs
  }, [open, vehicle])

  const activeJob = jobs.find((j) => j.anchor.request.id === accepted) ?? null
  const mandi = MANDIS[0]
  const route = activeJob
    ? optimiseRoute(
        activeJob.anchor.request.pickup,
        activeJob.partners.map((p) => p.request.pickup),
        mandi.place,
        vehicle.fuelKmPerLitre,
      )
    : null

  return (
    <>
      <PageHeader
        title={`Jobs board`}
        subtitle={`${transporter.name} · ${vehicle.label} ${vehicle.registration} · ${weight(vehicle.capacityKg)} capacity`}
      />

      <div className="space-y-5 px-5 pb-8 sm:px-8">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Stat label="Open requests nearby" value={String(jobs.length)} hint="Within 30 km" />
          <Stat
            label="Combinable load"
            value={weight(
              jobs.reduce(
                (s, j) =>
                  s + j.anchor.request.weightKg + j.partners.reduce((x, p) => x + p.request.weightKg, 0),
                0,
              ),
            )}
          />
          <Stat label="Vehicle rate" value={`${rupees(vehicle.ratePerKm)}/km`} hint={`+ ${rupees(vehicle.fixedCharge)} fixed`} />
          <Stat label="Return loads offered" value={String(returnLoads?.length ?? 0)} tone="good" />
        </div>

        <Card>
          <CardHeader
            title="Available runs"
            subtitle="Nearby pickups already grouped into single trips"
          />
          <ul className="divide-y divide-line">
            {jobs.map(({ anchor, partners }) => {
              const load =
                anchor.request.weightKg + partners.reduce((s, p) => s + p.request.weightKg, 0)
              const trip = optimiseRoute(
                anchor.request.pickup,
                partners.map((p) => p.request.pickup),
                mandi.place,
                vehicle.fuelKmPerLitre,
              )
              const earning = vehicleCost(vehicle, trip.distanceKm)
              return (
                <li key={anchor.request.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-leaf-soft">
                    <Truck size={16} className="text-forest" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-[14px] font-medium">
                      {anchor.request.pickup.name}
                      {partners.length ? ` +${partners.length} more pickups` : ''} →{' '}
                      {mandi.label}
                    </div>
                    <div className="text-[12.5px] text-ink-soft">
                      {weight(load)} {cropById(anchor.request.cropId).label.toLowerCase()} ·{' '}
                      {km(trip.distanceKm)} · {duration(trip.durationMin)} · pickup{' '}
                      {clockTime(anchor.request.windowStart)}
                    </div>
                  </div>
                  <div className="tnum text-right">
                    <div className="text-[15px] font-semibold">{rupees(earning)}</div>
                    <div className="text-[11.5px] text-ink-faint">
                      less {rupees(trip.fuelCost)} diesel
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant={accepted === anchor.request.id ? 'secondary' : 'primary'}
                    onClick={() => {
                      setAccepted(anchor.request.id)
                      toast(`Run accepted · ${weight(load)} to ${mandi.label}`)
                    }}
                  >
                    {accepted === anchor.request.id ? 'Accepted' : 'Accept'}
                  </Button>
                </li>
              )
            })}
          </ul>
        </Card>

        {activeJob && route ? (
          <Card className="fade-up overflow-hidden">
            <CardHeader
              title="Your route"
              subtitle={`${route.stops.length} stops · ${km(route.distanceKm)} · ${duration(route.durationMin)}`}
              action={<Badge tone="forest">Start trip</Badge>}
            />
            <div className="px-5 pb-5">
              <MapPanel
                className="h-[300px]"
                route={route}
                markers={[
                  placeMarker(activeJob.anchor.request.pickup, 'you'),
                  ...activeJob.partners.map((p) => placeMarker(p.request.pickup, 'partner')),
                  placeMarker(mandi.place, 'mandi', mandi.label),
                ]}
              />
            </div>
          </Card>
        ) : null}

        <Card>
          <CardHeader
            title="Return loads"
            subtitle="Cargo matched to a leg that would otherwise run empty"
            action={
              <Badge tone="neutral">
                <Repeat size={12} />
                Reverse logistics
              </Badge>
            }
          />
          <ul className="divide-y divide-line">
            {(returnLoads ?? []).map((load) => (
              <li key={load.id} className="px-5 py-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="text-[14px] font-medium">
                      {load.fromPlace.name} → {load.toPlace.name}
                    </div>
                    <div className="text-[12.5px] text-ink-soft">
                      Outbound: {load.outboundCargo}. Return: {load.cargo}.
                    </div>
                  </div>
                  <div className="flex gap-6 text-right">
                    <div>
                      <div className="text-[11px] tracking-wide text-ink-faint uppercase">
                        Farmer saves
                      </div>
                      <div className="tnum text-[15px] font-semibold">{rupees(load.farmerSaving)}</div>
                    </div>
                    <div>
                      <div className="text-[11px] tracking-wide text-ink-faint uppercase">
                        You earn
                      </div>
                      <div className="tnum text-[15px] font-semibold text-good">
                        {rupees(load.transporterEarning)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] tracking-wide text-ink-faint uppercase">
                        Empty km avoided
                      </div>
                      <div className="tnum text-[15px] font-semibold">{load.emptyKmAvoided}</div>
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <div className="border-t border-line px-5 py-3">
            <Provenance>
              These two return-load matches are worked examples, not live matches — the matching
              engine behind them is the same distance-and-window logic used for load aggregation, but
              the seeded fleet does not currently run enough long-haul legs to generate them live.
            </Provenance>
          </div>
        </Card>
      </div>
    </>
  )
}
