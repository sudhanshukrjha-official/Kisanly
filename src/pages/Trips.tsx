import { Link, useParams } from 'react-router-dom'
import { Check, CircleDot, PartyPopper, Truck, UserCheck, UserX } from 'lucide-react'
import { PageHeader } from '@/layouts/AppShell'
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Divider,
  Empty,
  Provenance,
  Skeleton,
  Stat,
} from '@/components/ui'
import { MapPanel, placeMarker } from '@/components/MapPanel'
import { useLiveAsync } from '@/hooks/useAsync'
import { useAccount } from '@/hooks/useAccount'
import { transportService } from '@/services/transport'
import { toast } from '@/components/Toaster'
import { MANDI_BY_ID } from '@/data/geography'
import { cropById } from '@/data/crops'
import { leadMember, remainingKg } from '@/engine/trip'
import { clockTime, duration, km, rupees, weight } from '@/lib/utils'
import type { Account, Trip } from '@/types/domain'

export function Trips() {
  const { tripId } = useParams()
  const { account } = useAccount()

  const { data: trips, reload } = useLiveAsync(
    () =>
      account
        ? account.role === 'transporter'
          ? transportService.tripsOfTransporter(account.id)
          : transportService.tripsOfFarmer(account.id)
        : Promise.resolve([]),
    [account?.id, account?.role],
  )

  const trip = tripId ? trips?.find((t) => t.id === tripId) : trips?.[trips.length - 1]

  if (!account) {
    return (
      <>
        <PageHeader title="Trips" />
        <div className="px-5 sm:px-8">
          <Card className="p-6">
            <Skeleton className="h-4 w-48" />
          </Card>
        </div>
      </>
    )
  }

  if (!trips?.length || !trip) {
    return (
      <>
        <PageHeader title="Trips" />
        <div className="px-5 sm:px-8">
          <Card>
            <Empty
              title="Nothing booked yet"
              detail={
                account.role === 'transporter'
                  ? 'Quote on an open lot. When a farmer accepts your price, the trip appears here.'
                  : 'Publish a lot and accept a quote, or join a truck that is already going your way.'
              }
              action={
                <Link to={account.role === 'transporter' ? '/app/jobs' : '/app/lots'}>
                  <Button>{account.role === 'transporter' ? 'See open lots' : 'Go to My Lots'}</Button>
                </Link>
              }
            />
          </Card>
        </div>
      </>
    )
  }

  return <TripDetail trip={trip} account={account} trips={trips} onChange={reload} />
}

function TripDetail({
  trip,
  account,
  trips,
  onChange,
}: {
  trip: Trip
  account: Account
  trips: Trip[]
  onChange: () => void
}) {
  const mandi = MANDI_BY_ID.get(trip.mandiId)
  const lead = leadMember(trip)
  const isTransporter = trip.transporterId === account.id
  const isLead = lead?.farmerId === account.id
  const mine = trip.members.find((m) => m.farmerId === account.id)
  const delivered = trip.status === 'delivered'

  const { data: joins, reload: reloadJoins } = useLiveAsync(
    () => transportService.joinRequestsForTrip(trip.id),
    [trip.id],
  )
  const pending = (joins ?? []).filter((j) => j.status === 'pending')

  async function decide(joinId: string, approve: boolean) {
    try {
      const as = isTransporter ? 'transporter' : 'lead'
      if (approve) await transportService.approveJoin(joinId, as)
      else await transportService.declineJoin(joinId, as)
      toast(approve ? 'Approved' : 'Declined')
      reloadJoins()
      onChange()
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not record that', 'bad')
    }
  }

  return (
    <>
      <PageHeader
        title={mandi ? `Trip to ${mandi.label}` : 'Trip'}
        subtitle={`${trip.members.length} lot${trip.members.length > 1 ? 's' : ''} on board · ${weight(remainingKg(trip))} still free`}
        action={
          <Badge tone={delivered ? 'good' : 'warn'}>
            {delivered ? 'Delivered' : trip.status === 'in-transit' ? 'In transit' : trip.status === 'pickup' ? 'Collecting' : 'Booked'}
          </Badge>
        }
      />

      <div className="space-y-5 px-5 pb-8 sm:px-8">
        {trips.length > 1 ? (
          <div className="flex flex-wrap gap-2">
            {trips.map((t) => (
              <Link key={t.id} to={`/app/trips/${t.id}`}>
                <Badge tone={t.id === trip.id ? 'forest' : 'neutral'}>
                  {MANDI_BY_ID.get(t.mandiId)?.label ?? t.id} · {t.members.length} lot
                  {t.members.length > 1 ? 's' : ''}
                </Badge>
              </Link>
            ))}
          </div>
        ) : null}

        {pending.length && (isTransporter || isLead) ? (
          <Card className="fade-up border-earth/30 bg-earth-soft/50">
            <CardHeader
              title={`${pending.length} farmer${pending.length > 1 ? 's want' : ' wants'} to join this trip`}
              subtitle={
                isTransporter
                  ? 'You own the capacity, so you decide — and so does the farmer who booked it.'
                  : 'It is your trip, so you decide — and so does the transporter.'
              }
            />
            <ul className="divide-y divide-line">
              {pending.map((join) => {
                const alreadyMine = isTransporter
                  ? join.transporterApproved !== null
                  : join.leadFarmerApproved !== null
                return (
                  <li key={join.id} className="px-5 py-4">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="text-[14px] font-medium">
                          {join.farmerName} · {weight(join.weightKg)}
                        </div>
                        <div className="text-[12.5px] text-ink-soft">
                          Pickup at {join.pickup.name} · {km(join.detourKm)} extra on the route
                        </div>
                        {join.message ? (
                          <p className="mt-1 text-[12.5px] text-ink-soft italic">“{join.message}”</p>
                        ) : null}
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          <Badge tone={join.transporterApproved ? 'good' : 'neutral'}>
                            Transporter{' '}
                            {join.transporterApproved === null
                              ? 'undecided'
                              : join.transporterApproved
                                ? 'agreed'
                                : 'declined'}
                          </Badge>
                          <Badge tone={join.leadFarmerApproved ? 'good' : 'neutral'}>
                            {lead?.farmerName ?? 'Lead farmer'}{' '}
                            {join.leadFarmerApproved === null
                              ? 'undecided'
                              : join.leadFarmerApproved
                                ? 'agreed'
                                : 'declined'}
                          </Badge>
                        </div>
                      </div>
                      {alreadyMine ? (
                        <Badge tone="neutral">Waiting on the other side</Badge>
                      ) : (
                        <div className="flex gap-2">
                          <Button size="sm" onClick={() => decide(join.id, true)}>
                            <UserCheck size={14} />
                            Add them
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => decide(join.id, false)}>
                            <UserX size={14} />
                            No
                          </Button>
                        </div>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          </Card>
        ) : null}

        {delivered && mine ? (
          <Card className="overflow-hidden">
            <div className="flex items-center gap-3 border-b border-line bg-leaf-soft px-5 py-4">
              <PartyPopper size={18} className="text-forest" />
              <div>
                <div className="text-[15px] font-semibold text-forest">Delivered</div>
                <div className="text-[12.5px] text-forest/80">
                  {weight(mine.weightKg)} {cropById(mine.cropId).label.toLowerCase()} to {mandi?.label}
                </div>
              </div>
            </div>
            <div className="grid gap-3 p-5 sm:grid-cols-3">
              <Stat label="You paid" value={rupees(mine.cost)} />
              <Stat label="Alone it would have cost" value={rupees(mine.costAlone)} />
              <Stat
                label="Saved by sharing"
                value={rupees(Math.max(0, mine.costAlone - mine.cost))}
                tone="good"
              />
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
                className="h-[300px]"
                route={trip.route}
                markers={[
                  ...trip.members.map((m) => placeMarker(m.pickup, 'partner', m.farmerName)),
                  ...(mandi ? [placeMarker(mandi.place, 'mandi', mandi.label)] : []),
                ]}
              />
            </div>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader
              title="Who is on board"
              subtitle={`${weight(trip.capacityKg)} vehicle · ${rupees(trip.agreedPrice)} agreed for ${km(trip.baseDistanceKm)}`}
            />
            <ul className="divide-y divide-line px-5">
              {trip.members.map((m) => (
                <li key={m.lotId} className="flex items-center justify-between py-3">
                  <div className="min-w-0">
                    <div className="text-[13.5px] font-medium">
                      {m.farmerName}
                      {m.farmerId === account.id ? (
                        <span className="text-leaf"> · you</span>
                      ) : null}
                      {m.isLead ? <span className="text-ink-faint"> · booked it</span> : null}
                    </div>
                    <div className="text-[12px] text-ink-soft">
                      {weight(m.weightKg)} {cropById(m.cropId).label.toLowerCase()} · {m.pickup.name}
                    </div>
                  </div>
                  <div className="tnum text-right text-[13.5px] font-semibold">{rupees(m.cost)}</div>
                </li>
              ))}
            </ul>
            <div className="px-5 pb-5">
              <Provenance>
                The bill is split by weight across everyone on board, and extra kilometres to collect
                a new lot are charged at the rate the original quote implies. Every time somebody
                joins, the shares above go down.
              </Provenance>
            </div>
          </Card>
        </div>

        <Card>
          <CardHeader title="Progress" />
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

            {isTransporter ? (
              <>
                <Divider className="my-4" />
                <Button
                  className="w-full"
                  disabled={delivered}
                  onClick={async () => {
                    await transportService.advance(trip.id)
                    onChange()
                  }}
                >
                  <Truck size={15} />
                  {delivered ? 'Trip complete' : 'Move to the next step'}
                </Button>
                <Provenance className="mt-3">
                  Progress is advanced by the transporter, not by a GPS feed. There is no tracking
                  hardware behind this screen and the app does not pretend otherwise.
                </Provenance>
              </>
            ) : (
              <Provenance className="mt-4">
                Your transporter updates this as the trip runs. There is no GPS feed behind it.
              </Provenance>
            )}
          </div>
        </Card>
      </div>
    </>
  )
}
