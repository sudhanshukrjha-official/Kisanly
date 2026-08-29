import { Link, useParams } from 'react-router-dom'
import { Check, CircleDot, PartyPopper } from 'lucide-react'
import { PageHeader } from '@/layouts/AppShell'
import { Badge, Button, Card, CardHeader, Divider, Empty, Provenance, Stat } from '@/components/ui'
import { MapPanel, placeMarker } from '@/components/MapPanel'
import { useLiveAsync } from '@/hooks/useAsync'
import { transportService } from '@/services/transport'
import { farmService } from '@/services/farm'
import { intelligenceService } from '@/services/intelligence'
import { MANDI_BY_ID } from '@/data/geography'
import { VEHICLES, PARTY_BY_ID } from '@/data/seed'
import { cropById } from '@/data/crops'
import { clockTime, duration, km, percent, rupees, weight } from '@/lib/utils'

export function Tracking() {
  const { tripId } = useParams()
  const { data: trips, reload } = useLiveAsync(() => transportService.myTrips(), [])
  const trip = tripId ? trips?.find((t) => t.id === tripId) : trips?.[0]

  const { data: lot } = useLiveAsync(
    () => (trip ? farmService.lot(trip.lotId) : Promise.resolve(null)),
    [trip?.lotId],
  )
  const { data: plan } = useLiveAsync(
    () => (lot ? intelligenceService.planFor(lot) : Promise.resolve(null)),
    [lot?.id],
  )

  if (!trips?.length || !trip) {
    return (
      <>
        <PageHeader title="Live Tracking" />
        <div className="px-5 sm:px-8">
          <Card>
            <Empty
              title="Nothing on the road"
              detail="Book a transport job and it will appear here."
              action={
                <Link to="/app/transport">
                  <Button>Plan transport</Button>
                </Link>
              }
            />
          </Card>
        </div>
      </>
    )
  }

  const vehicle = VEHICLES.find((v) => v.id === trip.vehicleId)
  const transporter = vehicle ? PARTY_BY_ID.get(vehicle.transporterId) : null
  const mandi = MANDI_BY_ID.get(trip.mandiId)
  const delivered = trip.status === 'delivered'
  const crop = lot ? cropById(lot.cropId) : null

  return (
    <>
      <PageHeader
        title={`Shipment ${trip.id}`}
        subtitle={
          vehicle && mandi
            ? `${vehicle.label} ${vehicle.registration} → ${mandi.label}`
            : undefined
        }
        action={
          <Badge tone={delivered ? 'good' : 'warn'}>
            {delivered ? 'Delivered' : trip.status === 'in-transit' ? 'In transit' : 'Pickup'}
          </Badge>
        }
      />

      <div className="space-y-5 px-5 pb-8 sm:px-8">
        {delivered && plan && lot && crop ? (
          <Card className="overflow-hidden">
            <div className="flex items-center gap-3 border-b border-line bg-leaf-soft px-5 py-4">
              <PartyPopper size={18} className="text-forest" />
              <div>
                <div className="text-[15px] font-semibold text-forest">Delivered and sold</div>
                <div className="text-[12.5px] text-forest/80">
                  {weight(lot.weightKg)} {crop.label.toLowerCase()} at {mandi?.label}
                </div>
              </div>
            </div>
            <div className="grid gap-3 p-5 sm:grid-cols-2 xl:grid-cols-4">
              <Stat label="Gross revenue" value={rupees(plan.grossRevenue)} />
              <Stat label="Transport" value={`− ${rupees(plan.recommendation.transportCost)}`} />
              <Stat
                label="Loss in transit"
                value={`− ${rupees(plan.recommendation.lossValue)}`}
                hint={percent(plan.recommendation.spoilage.spoilage)}
              />
              <Stat label="Net realization" value={rupees(plan.netRealization)} tone="good" />
            </div>
            <div className="border-t border-line px-5 py-4">
              <div className="flex flex-wrap gap-x-8 gap-y-2 text-[13px]">
                <span className="text-ink-soft">
                  Saved by pooling:{' '}
                  <strong className="font-semibold text-ink">{rupees(plan.savingVsSolo)}</strong>
                </span>
                <span className="text-ink-soft">
                  Partners on the trip:{' '}
                  <strong className="font-semibold text-ink">
                    {plan.recommendation.aggregation.partners.length}
                  </strong>
                </span>
              </div>
            </div>
          </Card>
        ) : null}

        <div className="grid gap-5 lg:grid-cols-5">
          <Card className="overflow-hidden lg:col-span-3">
            <CardHeader
              title="Route"
              subtitle={`${km(trip.route.distanceKm)} · ${duration(trip.route.durationMin)}`}
            />
            <div className="px-5 pb-5">
              <MapPanel
                className="h-[320px]"
                route={trip.route}
                markers={[
                  ...trip.route.stops.map((s, i) =>
                    placeMarker(
                      s,
                      i === 0 ? 'you' : i === trip.route.stops.length - 1 ? 'mandi' : 'partner',
                    ),
                  ),
                ]}
              />
            </div>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader
              title="Progress"
              subtitle={transporter ? `${transporter.name} · ${vehicle?.registration}` : undefined}
            />
            <div className="px-5 pb-5">
              <ol className="space-y-0">
                {trip.events.map((event, i) => (
                  <li key={event.label} className="flex gap-3 py-2">
                    <div className="flex flex-col items-center">
                      <span
                        className={
                          event.done
                            ? 'flex h-5 w-5 items-center justify-center rounded-full bg-leaf text-white'
                            : 'flex h-5 w-5 items-center justify-center rounded-full border border-line bg-white text-ink-faint'
                        }
                      >
                        {event.done ? <Check size={12} /> : <CircleDot size={11} />}
                      </span>
                      {i < trip.events.length - 1 ? (
                        <span className={event.done ? 'w-px flex-1 bg-leaf/40' : 'w-px flex-1 bg-line'} />
                      ) : null}
                    </div>
                    <div className="pb-1">
                      <div
                        className={
                          event.done ? 'text-[13.5px] font-medium text-ink' : 'text-[13.5px] text-ink-faint'
                        }
                      >
                        {event.label}
                      </div>
                      {event.at ? (
                        <div className="text-[11.5px] text-ink-faint">{clockTime(event.at)}</div>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ol>

              <Divider className="my-4" />

              <Button
                className="w-full"
                variant={delivered ? 'secondary' : 'primary'}
                disabled={delivered}
                onClick={async () => {
                  await transportService.advance(trip.id)
                  reload()
                }}
              >
                {delivered ? 'Trip complete' : 'Advance to next step'}
              </Button>

              <Provenance className="mt-3">
                Tracking is simulated. There is no GPS feed behind this screen — the button moves the
                shipment on so the flow can be shown end to end, and the interface says so rather
                than implying a live vehicle.
              </Provenance>
            </div>
          </Card>
        </div>
      </div>
    </>
  )
}
