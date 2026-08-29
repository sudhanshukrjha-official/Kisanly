import { useState } from 'react'
import { Link } from 'react-router-dom'
import { HandHeart, Route, Truck } from 'lucide-react'
import { PageHeader } from '@/layouts/AppShell'
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Empty,
  Field,
  Provenance,
  Select,
  Skeleton,
  TextInput,
} from '@/components/ui'
import { MapPanel, placeMarker } from '@/components/MapPanel'
import { useLiveAsync } from '@/hooks/useAsync'
import { useAccount } from '@/hooks/useAccount'
import { farmService } from '@/services/farm'
import { transportService } from '@/services/transport'
import { toast } from '@/components/Toaster'
import { cropById } from '@/data/crops'
import { JOIN_CORRIDOR_KM } from '@/engine/trip'
import { km, rupees, weight } from '@/lib/utils'
import type { HarvestLot, NearbyTrip } from '@/types/domain'

/**
 * The feature this whole app turns on.
 *
 * A farmer with a small lot does not need to find three neighbours and organise
 * a truck. Somebody near them has already booked one, and it has room. This
 * screen shows the trucks whose route already passes close by, what a share
 * would cost, and lets the farmer ask to be added - the transporter and the
 * farmer who booked it both have to say yes (docs/adr/0005).
 */
export function NearbyTrucks() {
  const { account } = useAccount()
  const { data: lots } = useLiveAsync(
    () => (account ? farmService.lotsOf(account.id) : Promise.resolve([])),
    [account?.id],
  )

  const joinable = (lots ?? []).filter((l) => l.status === 'planned' || l.status === 'seeking-transport')
  const [lotId, setLotId] = useState<string | null>(null)
  const lot = joinable.find((l) => l.id === lotId) ?? joinable[0] ?? null

  const { data: nearby, loading, reload } = useLiveAsync(
    () =>
      account && lot
        ? transportService.tripsNear(lot.pickup, lot.weightKg, account.id)
        : Promise.resolve([]),
    [account?.id, lot?.id, lot?.weightKg],
  )

  if (!joinable.length) {
    return (
      <>
        <PageHeader title="Trucks Near Me" />
        <div className="px-5 sm:px-8">
          <Card>
            <Empty
              title="Add a lot to see trucks"
              detail="FarmApp matches trucks against a specific lot — its weight decides whether there is room, and its pickup decides whether the route passes you."
              action={
                <Link to="/app/lots">
                  <Button>Go to My Lots</Button>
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
        title="Trucks Near Me"
        subtitle={`Vehicles already booked by other farmers, with room to spare, whose route passes within ${JOIN_CORRIDOR_KM} km of your pickup.`}
      />

      <div className="space-y-5 px-5 pb-8 sm:px-8">
        <Card>
          <div className="px-5 py-5">
            <Field label="Which lot do you want to send?">
              <Select value={lot?.id ?? ''} onChange={(e) => setLotId(e.target.value)}>
                {joinable.map((l) => (
                  <option key={l.id} value={l.id}>
                    {weight(l.weightKg)} {cropById(l.cropId).label.toLowerCase()} · {l.pickup.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
        </Card>

        {loading ? (
          <Card className="space-y-3 p-6">
            <Skeleton className="h-4 w-56" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-2/3" />
          </Card>
        ) : nearby?.length ? (
          nearby.map((n) => <NearbyTripCard key={n.trip.id} nearby={n} lot={lot!} onJoined={reload} />)
        ) : (
          <Card>
            <Empty
              title="No trucks going your way yet"
              detail={`Nothing booked has both room for ${weight(lot!.weightKg)} and a route within ${JOIN_CORRIDOR_KM} km of ${lot!.pickup.name}. Ask for your own transport instead — once you book, your spare capacity shows up here for everyone else.`}
              action={
                <Link to="/app/lots">
                  <Button>Ask for transport</Button>
                </Link>
              }
            />
          </Card>
        )}
      </div>
    </>
  )
}

function NearbyTripCard({
  nearby,
  lot,
  onJoined,
}: {
  nearby: NearbyTrip
  lot: HarvestLot
  onJoined: () => void
}) {
  const [message, setMessage] = useState('')
  const [asking, setAsking] = useState(false)
  const [asked, setAsked] = useState(false)

  const saving = Math.max(0, nearby.soloCost - nearby.estimatedShare)

  async function ask() {
    setAsking(true)
    try {
      await transportService.requestJoin({
        tripId: nearby.trip.id,
        lot,
        message,
      })
      toast(`Asked ${nearby.leadFarmer} and ${nearby.transporter.name} to add your lot`)
      setAsked(true)
      onJoined()
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not send that request', 'bad')
    } finally {
      setAsking(false)
    }
  }

  return (
    <Card className="overflow-hidden">
      <CardHeader
        title={`${nearby.vehicle.label} to ${nearby.mandi.label}`}
        subtitle={`${nearby.vehicle.registration} · booked by ${nearby.leadFarmer} · driven by ${nearby.transporter.name}`}
        action={
          <Badge tone="good">
            <Truck size={12} />
            {weight(nearby.remainingKg)} free
          </Badge>
        }
      />

      <div className="grid gap-px border-y border-line bg-line sm:grid-cols-4">
        <Fact label="Passes within" value={km(nearby.nearestApproachKm)} hint="of your pickup" />
        <Fact
          label="Detour to collect you"
          value={km(nearby.detourKm)}
          hint={`${rupees(nearby.detourCharge)}, paid by you`}
        />
        <Fact label="Your share" value={rupees(nearby.estimatedShare)} strong />
        <Fact
          label="Others save"
          value={rupees(nearby.savingForOthers)}
          hint="split across the farmers already on board"
        />
      </div>

      <div className="grid gap-5 px-5 py-5 lg:grid-cols-2">
        <div>
          <MapPanel
            className="h-[240px]"
            route={nearby.trip.route}
            markers={[
              ...nearby.trip.members.map((m) => placeMarker(m.pickup, 'partner', m.farmerName)),
              placeMarker(lot.pickup, 'you', 'Your pickup'),
              placeMarker(nearby.mandi.place, 'mandi', nearby.mandi.label),
            ]}
          />
          <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-ink-soft">
            <Route size={13} />
            {nearby.trip.route.stops.map((s, i) => (
              <span key={`${s.name}-${i}`}>
                {s.name}
                {i < nearby.trip.route.stops.length - 1 ? ' →' : ''}
              </span>
            ))}
          </div>
        </div>

        <div>
          <div className="rounded-lg bg-canvas px-4 py-3.5">
            <div className="text-[12px] font-medium tracking-wide text-ink-faint uppercase">
              On board now
            </div>
            <ul className="mt-2 space-y-1.5">
              {nearby.trip.members.map((m) => (
                <li key={m.lotId} className="flex items-center justify-between text-[13px]">
                  <span>
                    {m.farmerName}
                    {m.isLead ? <span className="text-ink-faint"> · booked it</span> : null}
                  </span>
                  <span className="tnum">{weight(m.weightKg)}</span>
                </li>
              ))}
              <li className="flex items-center justify-between border-t border-line pt-1.5 text-[13px] font-medium text-forest">
                <span>You would add</span>
                <span className="tnum">{weight(lot.weightKg)}</span>
              </li>
            </ul>
          </div>

          {asked ? (
            <div className="mt-4 rounded-lg bg-good-soft px-4 py-3 text-[13px] text-good">
              Asked. {nearby.leadFarmer} and {nearby.transporter.name} both have to agree before your
              lot goes on.
            </div>
          ) : (
            <>
              <div className="mt-4">
                <Field label="Message (optional)">
                  <TextInput
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="I can have it at the roadside by 6am"
                  />
                </Field>
              </div>
              <Button className="mt-3 w-full" onClick={ask} disabled={asking}>
                <HandHeart size={15} />
                {asking ? 'Sending…' : `Ask to add ${weight(lot.weightKg)}`}
              </Button>
            </>
          )}

          <Provenance className="mt-3">
            You pay a weight-share of the price already agreed for this trip, plus the detour to
            collect you at the vehicle's running rate. The farmers already on board never pay for
            your detour — their share only goes down. Sending alone would cost about{' '}
            {rupees(nearby.soloCost)}, so joining saves you {rupees(saving)}.
          </Provenance>
        </div>
      </div>
    </Card>
  )
}

function Fact({
  label,
  value,
  hint,
  strong,
}: {
  label: string
  value: string
  hint?: string
  strong?: boolean
}) {
  return (
    <div className="bg-surface px-5 py-3.5">
      <div className="text-[11.5px] tracking-wide text-ink-faint uppercase">{label}</div>
      <div
        className={
          strong
            ? 'tnum mt-1 text-[19px] leading-none font-semibold text-good'
            : 'tnum mt-1 text-[19px] leading-none font-semibold text-ink'
        }
      >
        {value}
      </div>
      {hint ? <div className="mt-1 text-[11.5px] text-ink-faint">{hint}</div> : null}
    </div>
  )
}
