import { Link } from 'react-router-dom'
import { ArrowRight, Route, Sparkles, Truck } from 'lucide-react'
import { PageHeader } from '@/layouts/AppShell'
import { Badge, Button, Card, CardHeader, Empty, Provenance, Skeleton, Stat } from '@/components/ui'
import { useT } from '@/i18n'
import { useLiveAsync } from '@/hooks/useAsync'
import { useAccount } from '@/hooks/useAccount'
import { farmService } from '@/services/farm'
import { transportService } from '@/services/transport'
import { equipmentService } from '@/services/equipment'
import { CROP_BY_ID } from '@/data/crops'
import { MANDI_BY_ID } from '@/data/geography'
import { POOL_RATE_PER_KG_KM } from '@/data/vehicles'
import { day, percent, rupees, weight } from '@/lib/utils'

export function Dashboard() {
  const { t } = useT()
  const { account, loading } = useAccount()

  // A frame while the account loads: a bare skeleton with no heading reads as a
  // broken screen rather than a loading one.
  if (loading || !account) {
    return (
      <>
        <PageHeader title={t('Dashboard')} />
        <div className="space-y-3 px-5 sm:px-8">
          <Skeleton className="h-4 w-56" />
          <Skeleton className="h-3 w-full max-w-md" />
        </div>
      </>
    )
  }

  if (account.role === 'farmer') return <FarmerHome accountId={account.id} name={account.name} />
  if (account.role === 'transporter') return <TransporterHome accountId={account.id} name={account.name} />
  if (account.role === 'owner') return <OwnerHome accountId={account.id} name={account.name} />
  return <AdminHome />
}

// ------------------------------------------------------------------ farmer

function FarmerHome({ accountId, name }: { accountId: string; name: string }) {
  const { t } = useT()
  const { data: lots } = useLiveAsync(() => farmService.lotsOf(accountId), [accountId])
  const { data: requests } = useLiveAsync(() => transportService.requestsOf(accountId), [accountId])
  const { data: trips } = useLiveAsync(() => transportService.tripsOfFarmer(accountId), [accountId])

  const unsent = (lots ?? []).filter((l) => l.status === 'planned')
  const waiting = (requests ?? []).filter((r) => r.status === 'open')
  const moving = (trips ?? []).filter((t) => t.status !== 'delivered')

  const next = unsent[0]
  const { data: comparison } = useLiveAsync(
    () =>
      next
        ? transportService.compareMandis(next.id, { windowDays: 2 })
        : Promise.resolve({ dedicated: [], pool: [] }),
    [next?.id],
  )

  const bestPool = comparison?.pool[0]
  const bestDedicated = comparison?.dedicated[0]
  const best =
    bestPool && bestDedicated
      ? bestPool.netRealization >= bestDedicated.netRealization
        ? bestPool
        : bestDedicated
      : undefined

  return (
    <>
      <PageHeader title={t('Good day, {name}', { name: name.split(' ')[0] })} />
      <div className="space-y-5 px-5 pb-10 sm:px-8">
        <div className="grid gap-3 sm:grid-cols-3">
          <Stat label={t('Lots not sent')} value={String(unsent.length)} />
          <Stat
            label={t('Waiting for a transporter')}
            value={String(waiting.length)}
            tone={waiting.length ? 'warn' : 'default'}
          />
          <Stat label={t('On the move')} value={String(moving.length)} tone={moving.length ? 'good' : 'default'} />
        </div>

        {next && best ? (
          <Card>
            <CardHeader
              title={
                <span className="flex items-center gap-2">
                  <Sparkles size={16} className="text-forest" />
                  Best for your {CROP_BY_ID.get(next.cropId)?.label.toLowerCase() ?? 'lot'}
                </span>
              }
              subtitle={`${weight(next.weightKg)} from ${next.pickup.name}`}
              action={
                <Link to={`/app/mandis?lot=${next.id}`}>
                  <Button size="sm">
                    {t('Compare')}
                    <ArrowRight size={15} />
                  </Button>
                </Link>
              }
            />
            <div className="px-5 pb-5">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="text-[17px] font-semibold tracking-tight text-ink">
                  {best.mandi.label}
                </span>
                <Badge tone={best.transportType === 'pool' ? 'neutral' : 'forest'}>
                  {t(best.transportType === 'pool' ? 'Pool' : 'Dedicated')}
                </Badge>
              </div>
              <div className="tnum mt-2 text-[26px] leading-none font-semibold tracking-tight text-ink">
                {rupees(best.netRealization)}
              </div>
              <p className="mt-1.5 text-[13px] text-ink-soft">
                after {rupees(best.transportCost)} transport and {percent(best.spoilage.spoilage)}{' '}
                spoilage
              </p>
              <Provenance className="mt-3">
                Both transport types were priced and ranked separately; this is whichever left you more.
              </Provenance>
            </div>
          </Card>
        ) : (
          <Card>
            <Empty
              title={t(lots?.length ? 'Everything is sent' : 'Add your first lot')}
              detail={t(
                lots?.length
                  ? 'Nothing is waiting to be sent to market.'
                  : 'Kisanly works out where a lot is worth the most once it knows the crop, the weight and where it is.',
              )}
              action={
                <Link to="/app/lots">
                  <Button>{t(lots?.length ? 'My lots' : 'Add a lot')}</Button>
                </Link>
              }
            />
          </Card>
        )}
      </div>
    </>
  )
}

// -------------------------------------------------------------- transporter

function TransporterHome({ accountId, name }: { accountId: string; name: string }) {
  const { t } = useT()
  const { data: lanes } = useLiveAsync(() => transportService.lanesOf(accountId), [accountId])
  const { data: matches } = useLiveAsync(() => transportService.matchesFor(accountId), [accountId])
  const { data: trips } = useLiveAsync(() => transportService.tripsOfTransporter(accountId), [accountId])

  const loadingTrips = (trips ?? []).filter((t) => t.status === 'loading')
  const activeLanes = (lanes ?? []).filter((l) => l.active)

  return (
    <>
      <PageHeader title={t('Good day, {name}', { name: name.split(' ')[0] })} />
      <div className="space-y-5 px-5 pb-10 sm:px-8">
        <div className="grid gap-3 sm:grid-cols-3">
          <Stat label={t('Active lanes')} value={String(activeLanes.length)} />
          <Stat
            label={t('Requests waiting')}
            value={String(matches?.length ?? 0)}
            tone={matches?.length ? 'good' : 'default'}
          />
          <Stat label={t('Vehicles loading')} value={String(loadingTrips.length)} />
        </div>

        {loadingTrips.map((trip) => (
          <Card key={trip.id}>
            <CardHeader
              title={
                <span className="flex items-center gap-2">
                  <Truck size={16} className="text-ink-faint" />
                  Loading for {MANDI_BY_ID.get(trip.mandiId)?.label ?? trip.mandiId}
                </span>
              }
              subtitle={`Leaves by ${day(trip.departBy)} — loaded or not.`}
              action={
                <Link to="/app/trips">
                  <Button size="sm" variant="secondary">
                    Open
                  </Button>
                </Link>
              }
            />
            <div className="px-5 pb-5 text-[13px] text-ink-soft">
              {weight(trip.members.reduce((s, m) => s + m.weightKg, 0))} of {weight(trip.capacityKg)} ·{' '}
              {trip.members.length} {trip.members.length === 1 ? 'lot' : 'lots'} ·{' '}
              <span className="tnum">{rupees(trip.members.reduce((s, m) => s + m.price, 0))}</span> committed
            </div>
          </Card>
        ))}

        <Card>
          <Empty
            title={
              !activeLanes.length
                ? 'Declare a lane to start receiving requests'
                : matches?.length
                  ? `${matches.length} request${matches.length > 1 ? 's' : ''} you could take`
                  : 'Nothing waiting right now'
            }
            detail={
              !activeLanes.length
                ? 'A lane is a base, a destination and how far you will go to collect. Requests reach you through it.'
                : matches?.length
                  ? `Pooled loads pay ${rupees(POOL_RATE_PER_KG_KM, { decimals: true })} per kg per km. Take the ones that fill the vehicle without pulling your departure forward.`
                  : 'No open request is going where your lanes go. Widening a radius or adding a lane changes that.'
            }
            action={
              <Link to={activeLanes.length ? '/app/requests' : '/app/lanes'}>
                <Button>
                  {activeLanes.length ? 'See requests' : 'Set up a lane'}
                  <Route size={15} />
                </Button>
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
  const { t } = useT()
  const { data: listings } = useLiveAsync(() => equipmentService.listingsOf(accountId), [accountId])
  const { data: alerts } = useLiveAsync(() => equipmentService.demandAlerts(), [])

  const relevant = (alerts ?? []).filter((a) =>
    (listings ?? []).some((l) => l.category === a.category),
  )

  return (
    <>
      <PageHeader title={t('Good day, {name}', { name: name.split(' ')[0] })} />
      <div className="space-y-5 px-5 pb-8 sm:px-8">
        <div className="grid gap-3 sm:grid-cols-3">
          <Stat label={t('Machines listed')} value={String(listings?.length ?? 0)} />
          <Stat
            label="Demand clusters nearby"
            value={String(relevant.length)}
            tone={relevant.length ? 'good' : 'default'}
          />
          <Stat
            label="Open requests in the district"
            value={String(alerts?.reduce((s, a) => s + a.requests.length, 0) ?? 0)}
          />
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
