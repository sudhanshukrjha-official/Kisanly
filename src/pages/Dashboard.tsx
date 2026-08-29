import { Link } from 'react-router-dom'
import { ArrowRight, MapPin, Sparkles, Truck } from 'lucide-react'
import { PageHeader } from '@/layouts/AppShell'
import { Badge, Button, Card, CardHeader, Empty, Provenance, Skeleton, Stat } from '@/components/ui'
import { useLiveAsync } from '@/hooks/useAsync'
import { useAccount } from '@/hooks/useAccount'
import { farmService } from '@/services/farm'
import { transportService } from '@/services/transport'
import { accountService } from '@/services/accounts'
import { equipmentService } from '@/services/equipment'
import { cropById } from '@/data/crops'
import { MANDI_BY_ID } from '@/data/geography'
import { remainingKg } from '@/engine/trip'
import { day, km, rupees, weight } from '@/lib/utils'

export function Dashboard() {
  const { account, loading } = useAccount()

  // A frame while the account loads: a bare skeleton with no heading reads as a
  // broken screen rather than a loading one.
  if (loading || !account) {
    return (
      <>
        <PageHeader title="Dashboard" />
        <div className="space-y-3 px-5 sm:px-8">
          <Skeleton className="h-4 w-56" />
          <Skeleton className="h-3 w-full max-w-md" />
        </div>
      </>
    )
  }

  if (account.role === 'farmer') return <FarmerHome accountId={account.id} name={account.name} place={account.place} />
  if (account.role === 'transporter') return <TransporterHome accountId={account.id} name={account.name} />
  if (account.role === 'owner') return <OwnerHome accountId={account.id} name={account.name} />
  return <AdminHome />
}

// ------------------------------------------------------------------ farmer

function FarmerHome({
  accountId,
  name,
  place,
}: {
  accountId: string
  name: string
  place: { name: string; district: string; lat: number; lng: number }
}) {
  const { data: lots } = useLiveAsync(() => farmService.lotsOf(accountId), [accountId])
  const { data: trips } = useLiveAsync(() => transportService.tripsOfFarmer(accountId), [accountId])
  const { data: awaiting } = useLiveAsync(
    () => transportService.joinRequestsAwaiting(accountId),
    [accountId],
  )

  const active = lots?.find((l) => l.status !== 'delivered') ?? null
  const { data: candidates } = useLiveAsync(
    () => (active ? transportService.rankMandisFor(active) : Promise.resolve([])),
    [active?.id, active?.weightKg, active?.cropId],
  )
  const best = candidates?.[0] ?? null

  const { data: nearby } = useLiveAsync(
    () =>
      active && (active.status === 'planned' || active.status === 'seeking-transport')
        ? transportService.tripsNear(active.pickup, active.weightKg, accountId)
        : Promise.resolve([]),
    [active?.id, active?.weightKg],
  )

  if (!lots?.length) {
    return (
      <>
        <PageHeader title={`Welcome, ${name.split(' ')[0]}`} />
        <div className="px-5 sm:px-8">
          <Card>
            <Empty
              title="Nothing here yet — and that is correct"
              detail="FarmApp starts empty. Add the lot you are about to harvest and it will rank every mandi you can reach, publish it to transporters, and show you any truck already heading that way with room to spare."
              action={
                <Link to="/app/lots">
                  <Button>Add your first lot</Button>
                </Link>
              }
            />
          </Card>
        </div>
      </>
    )
  }

  return (
    <>
      <PageHeader
        title={`Good day, ${name.split(' ')[0]}`}
        subtitle={`${lots.length} lot${lots.length > 1 ? 's' : ''} on your books`}
        action={
          <Badge tone="neutral">
            <MapPin size={12} />
            {place.name}, {place.district}
          </Badge>
        }
      />

      <div className="space-y-5 px-5 pb-8 sm:px-8">
        {awaiting?.length ? (
          <Card className="border-earth/30 bg-earth-soft/50">
            <div className="flex flex-wrap items-center gap-4 px-5 py-4">
              <div className="min-w-0 flex-1 text-[14px]">
                <strong className="font-semibold">
                  {awaiting.length} farmer{awaiting.length > 1 ? 's' : ''}
                </strong>{' '}
                {awaiting.length > 1 ? 'want' : 'wants'} to put a lot on a truck you booked.
              </div>
              <Link to="/app/trips">
                <Button size="sm">Review</Button>
              </Link>
            </div>
          </Card>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Stat
            label="Next lot"
            value={active ? weight(active.weightKg) : '—'}
            hint={active ? `${cropById(active.cropId).label} · ${day(active.harvestOn)}` : undefined}
          />
          <Stat
            label="Best mandi"
            value={best ? best.mandi.label : '—'}
            hint={best ? `${rupees(best.price.pricePerKg, { decimals: true })}/kg` : undefined}
          />
          <Stat
            label="You would keep"
            value={best ? rupees(best.netRealization) : '—'}
            tone="good"
            hint={best?.transportIsEstimate ? 'transport estimated' : 'transport agreed'}
          />
          <Stat
            label="Trucks going your way"
            value={String(nearby?.length ?? 0)}
            hint={nearby?.length ? 'with room for this lot' : 'none with room right now'}
          />
        </div>

        {best && active ? (
          <Card>
            <div className="flex items-start gap-3 px-5 pt-5">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-forest">
                <Sparkles size={16} className="text-white" />
              </span>
              <div>
                <h2 className="text-[15px] font-semibold tracking-tight">FarmApp Intelligence</h2>
                <Provenance className="mt-0.5">AI-assisted recommendation, fully explained</Provenance>
              </div>
            </div>
            <p className="px-5 pt-3 pb-4 text-[15px] leading-relaxed">
              Your {weight(active.weightKg)} of {cropById(active.cropId).label.toLowerCase()} nets
              most at <strong className="font-semibold">{best.mandi.label}</strong> —{' '}
              {rupees(best.netRealization)} after {km(best.route.distanceKm)} of transport and{' '}
              {(best.spoilage.spoilage * 100).toFixed(1)}% expected loss.
            </p>
            <div className="flex flex-wrap gap-3 px-5 pb-5">
              <Link to={`/app/mandis?lot=${active.id}`}>
                <Button>
                  See the comparison
                  <ArrowRight size={16} />
                </Button>
              </Link>
              {nearby?.length ? (
                <Link to="/app/nearby">
                  <Button variant="secondary">
                    <Truck size={15} />
                    {nearby.length} truck{nearby.length > 1 ? 's' : ''} with room
                  </Button>
                </Link>
              ) : (
                <Link to="/app/lots">
                  <Button variant="secondary">Ask for transport</Button>
                </Link>
              )}
            </div>
          </Card>
        ) : null}

        {trips?.length ? (
          <Card>
            <CardHeader title="Your trips" />
            <ul className="divide-y divide-line">
              {trips.map((t) => (
                <li key={t.id} className="flex flex-wrap items-center gap-4 px-5 py-3.5">
                  <div className="min-w-0 flex-1">
                    <div className="text-[14px] font-medium">
                      {MANDI_BY_ID.get(t.mandiId)?.label} · {t.members.length} lot
                      {t.members.length > 1 ? 's' : ''}
                    </div>
                    <div className="text-[12.5px] text-ink-soft">
                      {weight(remainingKg(t))} still free · {km(t.route.distanceKm)}
                    </div>
                  </div>
                  <Link to={`/app/trips/${t.id}`}>
                    <Button size="sm" variant="secondary">
                      Open
                    </Button>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        ) : null}
      </div>
    </>
  )
}

// ------------------------------------------------------------- transporter

function TransporterHome({ accountId, name }: { accountId: string; name: string }) {
  const { data: open } = useLiveAsync(() => transportService.openRequests(), [])
  const { data: trips } = useLiveAsync(
    () => transportService.tripsOfTransporter(accountId),
    [accountId],
  )
  const { data: awaiting } = useLiveAsync(
    () => transportService.joinRequestsAwaiting(accountId),
    [accountId],
  )
  const { data: vehicles } = useLiveAsync(() => accountService.vehiclesOf(accountId), [accountId])

  const earned = (trips ?? []).reduce((s, t) => s + t.agreedPrice, 0)

  return (
    <>
      <PageHeader
        title={`Good day, ${name.split(' ')[0]}`}
        subtitle={vehicles?.[0] ? `${vehicles[0].label} ${vehicles[0].registration}` : undefined}
      />
      <div className="space-y-5 px-5 pb-8 sm:px-8">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Stat label="Open lots to quote on" value={String(open?.length ?? 0)} />
          <Stat label="Your trips" value={String(trips?.length ?? 0)} />
          <Stat label="Awaiting your decision" value={String(awaiting?.length ?? 0)} tone={awaiting?.length ? 'warn' : 'default'} />
          <Stat label="Booked value" value={rupees(earned)} tone="good" />
        </div>

        {awaiting?.length ? (
          <Card className="border-earth/30 bg-earth-soft/50">
            <div className="flex flex-wrap items-center gap-4 px-5 py-4">
              <div className="min-w-0 flex-1 text-[14px]">
                <strong className="font-semibold">{awaiting.length}</strong> farmer
                {awaiting.length > 1 ? 's want' : ' wants'} to add a lot to a trip you are running.
              </div>
              <Link to="/app/trips">
                <Button size="sm">Review</Button>
              </Link>
            </div>
          </Card>
        ) : null}

        <Card>
          <Empty
            title={open?.length ? `${open.length} lot${open.length > 1 ? 's' : ''} waiting for a price` : 'No open lots right now'}
            detail={
              open?.length
                ? 'Quote what you would charge. If the farmer accepts, the trip is yours — and other farmers along the route can ask to fill the spare capacity.'
                : 'When a farmer publishes a lot it appears here.'
            }
            action={
              <Link to="/app/jobs">
                <Button>See open lots</Button>
              </Link>
            }
          />
        </Card>
      </div>
    </>
  )
}

// ------------------------------------------------------------------- owner

function OwnerHome({ accountId, name }: { accountId: string; name: string }) {
  const { data: listings } = useLiveAsync(() => equipmentService.listingsOf(accountId), [accountId])
  const { data: alerts } = useLiveAsync(() => equipmentService.demandAlerts(), [])

  const relevant = (alerts ?? []).filter((a) =>
    (listings ?? []).some((l) => l.category === a.category),
  )

  return (
    <>
      <PageHeader title={`Good day, ${name.split(' ')[0]}`} />
      <div className="space-y-5 px-5 pb-8 sm:px-8">
        <div className="grid gap-3 sm:grid-cols-3">
          <Stat label="Machines listed" value={String(listings?.length ?? 0)} />
          <Stat label="Demand clusters nearby" value={String(relevant.length)} tone={relevant.length ? 'good' : 'default'} />
          <Stat label="Open requests in the district" value={String(alerts?.reduce((s, a) => s + a.requests.length, 0) ?? 0)} />
        </div>
        <Card>
          <Empty
            title={listings?.length ? 'Your machines are listed' : 'List your first machine'}
            detail={
              listings?.length
                ? 'Farmers searching nearby will see them ranked on distance, availability, price and your record.'
                : 'Add a tractor, rotavator or harvester and farmers within range will find it.'
            }
            action={
              <Link to="/app/machines">
                <Button>{listings?.length ? 'Manage machines' : 'Add a machine'}</Button>
              </Link>
            }
          />
        </Card>
      </div>
    </>
  )
}

function AdminHome() {
  return (
    <>
      <PageHeader title="Platform" />
      <div className="px-5 sm:px-8">
        <Card>
          <Empty
            title="Platform view"
            detail="Activity across every account registered on this device."
            action={
              <Link to="/app/admin">
                <Button>Open the platform view</Button>
              </Link>
            }
          />
        </Card>
      </div>
    </>
  )
}
