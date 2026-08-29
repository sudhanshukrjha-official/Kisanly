import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Send, Truck } from 'lucide-react'
import { PageHeader } from '@/layouts/AppShell'
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Empty,
  Field,
  Provenance,
  Skeleton,
  TextInput,
} from '@/components/ui'
import { useLiveAsync } from '@/hooks/useAsync'
import { useAccount } from '@/hooks/useAccount'
import { transportService } from '@/services/transport'
import { accountService } from '@/services/accounts'
import { toast } from '@/components/Toaster'
import { cropById } from '@/data/crops'
import { MANDI_BY_ID } from '@/data/geography'
import { roadDistanceKm } from '@/engine/geo'
import { clockTime, day, km, rupees, shortDay, weight } from '@/lib/utils'
import type { TransportRequest } from '@/types/domain'

/** Where a transporter sees what farmers have published, and names a price. */
export function OpenLots() {
  const { account } = useAccount()
  const { data: vehicles } = useLiveAsync(
    () => (account ? accountService.vehiclesOf(account.id) : Promise.resolve([])),
    [account?.id],
  )
  const { data: requests, reload } = useLiveAsync(() => transportService.openRequests(), [])
  const { data: myQuotes, reload: reloadQuotes } = useLiveAsync(
    () => (account ? transportService.quotesBy(account.id) : Promise.resolve([])),
    [account?.id],
  )

  if (!account) {
    return (
      <>
        <PageHeader title="Open Lots" />
        <div className="px-5 sm:px-8">
          <Card className="p-6">
            <Skeleton className="h-4 w-48" />
          </Card>
        </div>
      </>
    )
  }

  const vehicle = vehicles?.[0]

  return (
    <>
      <PageHeader
        title="Open Lots"
        subtitle="Everything farmers have published. Quote a price; they decide."
        action={
          vehicle ? (
            <Badge tone="neutral">
              <Truck size={12} />
              {vehicle.label} {vehicle.registration} · {weight(vehicle.capacityKg)}
            </Badge>
          ) : null
        }
      />

      <div className="space-y-5 px-5 pb-8 sm:px-8">
        {!vehicle ? (
          <Card>
            <Empty
              title="No vehicle on file"
              detail="You need a vehicle registered before you can quote, so farmers know what is coming to collect them. Create a transporter account with a vehicle to continue."
            />
          </Card>
        ) : requests?.length ? (
          requests.map((request) => (
            <RequestCard
              key={request.id}
              request={request}
              transporterId={account.id}
              vehicleId={vehicle.id}
              vehicleCapacityKg={vehicle.capacityKg}
              transporterPlace={account.place}
              alreadyQuoted={(myQuotes ?? []).some(
                (q) => q.requestId === request.id && q.status === 'pending',
              )}
              onQuoted={() => {
                reload()
                reloadQuotes()
              }}
            />
          ))
        ) : (
          <Card>
            <Empty
              title="No open lots right now"
              detail="When a farmer publishes a lot it appears here. Sign in as a farmer in another tab to add one."
              action={
                <Link to="/app/trips">
                  <Button variant="secondary">See my trips</Button>
                </Link>
              }
            />
          </Card>
        )}
      </div>
    </>
  )
}

function RequestCard({
  request,
  transporterId,
  vehicleId,
  vehicleCapacityKg,
  transporterPlace,
  alreadyQuoted,
  onQuoted,
}: {
  request: TransportRequest
  transporterId: string
  vehicleId: string
  vehicleCapacityKg: number
  transporterPlace: { lat: number; lng: number }
  alreadyQuoted: boolean
  onQuoted: () => void
}) {
  const reference = transportService.referencePrice(request)
  const [price, setPrice] = useState(reference)
  const [note, setNote] = useState('')
  const [sending, setSending] = useState(false)

  const crop = cropById(request.cropId)
  const mandi = MANDI_BY_ID.get(request.destinationMandiId)
  const tooHeavy = request.weightKg > vehicleCapacityKg
  const distanceToPickup = roadDistanceKm(transporterPlace, request.pickup)

  async function send() {
    setSending(true)
    try {
      await transportService.quote({ requestId: request.id, transporterId, vehicleId, price, note })
      toast(`Quoted ${rupees(price)} — the farmer decides now`)
      onQuoted()
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not send that quote', 'bad')
    } finally {
      setSending(false)
    }
  }

  return (
    <Card>
      <CardHeader
        title={`${weight(request.weightKg)} ${crop.label.toLowerCase()} → ${mandi?.label ?? 'mandi'}`}
        subtitle={`Pickup at ${request.pickup.name} · ${km(distanceToPickup)} from you · ${day(request.windowStart)}, ${clockTime(request.windowStart)} to ${clockTime(request.windowEnd)}`}
        action={
          tooHeavy ? (
            <Badge tone="bad">Over your capacity</Badge>
          ) : alreadyQuoted ? (
            <Badge tone="good">Quoted</Badge>
          ) : (
            <Badge tone="neutral">{shortDay(request.windowStart)}</Badge>
          )
        }
      />

      {tooHeavy ? (
        <div className="px-5 pb-5">
          <p className="text-[13px] text-ink-soft">
            This lot is {weight(request.weightKg)} and your vehicle carries{' '}
            {weight(vehicleCapacityKg)}.
          </p>
        </div>
      ) : alreadyQuoted ? (
        <div className="px-5 pb-5">
          <p className="text-[13px] text-ink-soft">
            Your quote is with the farmer. If they accept, the trip appears under Trips — and its
            spare capacity becomes visible to other farmers along the route.
          </p>
        </div>
      ) : (
        <div className="px-5 pb-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Your price (₹)" hint={`Hire-rate reference ${rupees(reference)}`}>
              <TextInput
                type="number"
                min={0}
                step={50}
                value={price}
                onChange={(e) => setPrice(Math.max(0, Number(e.target.value)))}
              />
            </Field>
            <Field label="Note (optional)">
              <TextInput
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Can collect from 5:30am"
              />
            </Field>
            <div className="flex items-end">
              <Button className="w-full" onClick={send} disabled={sending}>
                <Send size={15} />
                {sending ? 'Sending…' : 'Send quote'}
              </Button>
            </div>
          </div>
          <Provenance className="mt-3">
            The reference is what this run costs at published hire rates for the smallest vehicle
            that fits the lot. A starting point, not a cap — you set your own price.
          </Provenance>
        </div>
      )}
    </Card>
  )
}
