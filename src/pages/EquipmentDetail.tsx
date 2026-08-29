import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, ShieldCheck, Users, Wrench } from 'lucide-react'
import { PageHeader } from '@/layouts/AppShell'
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Divider,
  Field,
  Provenance,
  Select,
  Skeleton,
} from '@/components/ui'
import { useLiveAsync } from '@/hooks/useAsync'
import { equipmentService } from '@/services/equipment'
import { toast } from '@/components/Toaster'
import { rupees, shortDay } from '@/lib/utils'

export function EquipmentDetail() {
  const { listingId } = useParams()
  const { data: listing, loading } = useLiveAsync(
    () => equipmentService.listing(listingId!),
    [listingId],
  )
  const { data: owner } = useLiveAsync(
    () => (listing ? equipmentService.owner(listing.ownerId) : Promise.resolve(null)),
    [listing?.ownerId],
  )

  const [date, setDate] = useState('2026-08-31')
  const [startHour, setStartHour] = useState(7)
  const [endHour, setEndHour] = useState(10)
  const [withOperator, setWithOperator] = useState(true)
  const [withTransport, setWithTransport] = useState(false)
  const [booking, setBooking] = useState(false)

  const { data: group } = useLiveAsync(
    () => (listing ? equipmentService.groupBookingFor(listing.id, date) : Promise.resolve(null)),
    [listing?.id, date],
  )
  const { data: bookings, reload } = useLiveAsync(() => equipmentService.bookings(), [])

  // The way back is part of the frame, not part of the content: a screen still
  // waiting for data must never be a screen you cannot leave.
  if (loading || !listing) {
    return (
      <>
        <BackLink />
        <PageHeader title="Loading machine…" />
        <div className="px-5 sm:px-8">
          <Card className="space-y-3 p-6">
            <Skeleton className="h-5 w-64" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-2/3" />
          </Card>
        </div>
      </>
    )
  }

  const hours = Math.max(0, endHour - startHour)
  const equipmentCost = listing.ratePerHour * hours
  const operatorCost = withOperator && listing.operatorAvailable ? listing.operatorRatePerHour * hours : 0
  const transportCost = withTransport && listing.transportAvailable ? listing.transportCharge : 0
  const total = equipmentCost + operatorCost + transportCost
  const availability = equipmentService.availability(listing, date)
  const mine = bookings?.filter((b) => b.listingId === listing.id) ?? []

  async function book() {
    setBooking(true)
    try {
      await equipmentService.book({
        listingId: listing!.id,
        lotId: null,
        date,
        startHour,
        endHour,
        withOperator,
        withTransport,
      })
      toast(`Booked ${listing!.brand} ${listing!.name} for ${shortDay(date)}`)
      reload()
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not book that slot', 'bad')
    } finally {
      setBooking(false)
    }
  }

  return (
    <>
      <BackLink />

      <PageHeader
        title={`${listing.brand} ${listing.name}`}
        subtitle={`${listing.place.name}, ${listing.place.district} · ${rupees(listing.ratePerHour)}/hour`}
        action={
          owner?.verified ? (
            <Badge tone="good">
              <ShieldCheck size={12} />
              Verified owner
            </Badge>
          ) : null
        }
      />

      <div className="grid gap-5 px-5 pb-8 sm:px-8 lg:grid-cols-5">
        <div className="space-y-5 lg:col-span-3">
          <Card>
            <CardHeader title="Trust" subtitle={owner?.name} />
            <div className="grid gap-px border-y border-line bg-line sm:grid-cols-4">
              <Fact label="Trust score" value={String(owner?.trustScore ?? '—')} />
              <Fact label="Rating" value={`${listing.rating.toFixed(1)} / 5`} />
              <Fact label="Bookings" value={String(listing.totalBookings)} />
              <Fact
                label="On time"
                value={owner ? `${Math.round(owner.trust.onTimeRate * 100)}%` : '—'}
              />
            </div>
            <div className="px-5 py-4">
              <Provenance>
                Trust score is computed from completed bookings, average rating, cancellation rate,
                verification and complaint history. Demo data, real formula.
              </Provenance>
            </div>
          </Card>

          <Card>
            <CardHeader title="Equipment health" subtitle="History an owner cannot quietly hide" />
            <div className="grid gap-px border-t border-line bg-line sm:grid-cols-4">
              <Fact label="Condition" value={listing.condition} />
              <Fact label="Last serviced" value={shortDay(listing.lastServicedOn)} />
              <Fact label="Next service" value={shortDay(listing.nextServiceDueOn)} />
              <Fact
                label="Reported issues"
                value={listing.reportedIssues === 0 ? 'None' : String(listing.reportedIssues)}
              />
            </div>
          </Card>

          <Card>
            <CardHeader title="Availability" subtitle="Next fourteen days" />
            <div className="flex flex-wrap gap-1.5 px-5 pb-5">
              {listing.calendar.map((d) => {
                const tone =
                  d.state === 'available'
                    ? 'bg-good-soft text-good'
                    : d.state === 'booked'
                      ? 'bg-bad-soft text-bad'
                      : 'bg-warn-soft text-warn'
                return (
                  <button
                    key={d.date}
                    onClick={() => setDate(d.date)}
                    className={`rounded-lg px-2.5 py-2 text-[12px] font-medium transition-transform hover:scale-105 ${tone} ${
                      d.date === date ? 'ring-2 ring-forest ring-offset-1' : ''
                    }`}
                  >
                    {shortDay(d.date)}
                  </button>
                )
              })}
            </div>
          </Card>

          {group ? (
            <Card className="border-leaf/30 bg-leaf-soft/50">
              <CardHeader
                title="Group booking available"
                subtitle={`${group.members.length} farmers need this machine on ${shortDay(group.date)}`}
                action={
                  <Badge tone="good">
                    <Users size={12} />
                    Save {rupees(group.savingEach)} each
                  </Badge>
                }
              />
              <div className="px-5 pb-5">
                <ul className="divide-y divide-line/70">
                  {group.members.map((m) => (
                    <li key={m.farmerId} className="flex items-center justify-between py-2">
                      <span className="text-[13.5px]">
                        {m.farmerName}
                        <span className="text-ink-faint"> · {m.distanceKm.toFixed(1)} km</span>
                      </span>
                      <span className="tnum text-[13.5px]">{m.hours} h</span>
                    </li>
                  ))}
                </ul>
                <Divider className="my-3" />
                <div className="flex items-center justify-between text-[13.5px]">
                  <span className="text-ink-soft">
                    {group.totalHours} hours booked as one day
                  </span>
                  <span className="tnum">
                    <span className="text-ink-faint line-through">{rupees(group.soloCostEach)}</span>{' '}
                    <strong className="font-semibold">{rupees(group.pooledCostEach)}</strong>
                  </span>
                </div>
                <Provenance className="mt-2">
                  Everyone still pays for their own hours. What pooling splits is the single trip the
                  machine makes to the village — formed from the open requests, not a fixed example.
                </Provenance>
              </div>
            </Card>
          ) : null}
        </div>

        <div className="lg:col-span-2">
          <Card className="lg:sticky lg:top-5">
            <CardHeader
              title="Book this machine"
              action={
                <Badge tone={availability === 'available' ? 'good' : 'bad'}>
                  {availability === 'available'
                    ? 'Available'
                    : availability === 'booked'
                      ? 'Booked'
                      : 'Maintenance'}
                </Badge>
              }
            />
            <div className="space-y-4 px-5 pb-5">
              <Field label="Date">
                <Select value={date} onChange={(e) => setDate(e.target.value)}>
                  {listing.calendar.map((d) => (
                    <option key={d.date} value={d.date}>
                      {shortDay(d.date)} — {d.state}
                    </option>
                  ))}
                </Select>
              </Field>

              <div className="grid grid-cols-2 gap-3">
                <Field label="From">
                  <Select value={startHour} onChange={(e) => setStartHour(Number(e.target.value))}>
                    {Array.from({ length: 12 }, (_, i) => i + 5).map((h) => (
                      <option key={h} value={h}>
                        {h}:00
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="To">
                  <Select value={endHour} onChange={(e) => setEndHour(Number(e.target.value))}>
                    {Array.from({ length: 13 }, (_, i) => i + 6).map((h) => (
                      <option key={h} value={h}>
                        {h}:00
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>

              <div className="space-y-2">
                <Toggle
                  checked={withOperator}
                  disabled={!listing.operatorAvailable}
                  onChange={setWithOperator}
                  label={`Operator (${rupees(listing.operatorRatePerHour)}/hour)`}
                  hint={listing.operatorAvailable ? undefined : 'This owner does not supply one'}
                />
                <Toggle
                  checked={withTransport}
                  disabled={!listing.transportAvailable}
                  onChange={setWithTransport}
                  label={`Delivery to field (${rupees(listing.transportCharge)})`}
                  hint={listing.transportAvailable ? undefined : 'Collection only'}
                />
              </div>

              <Divider />

              <dl className="space-y-1.5 text-[13px]">
                <Line label={`Machine · ${hours} h`} value={rupees(equipmentCost)} />
                {operatorCost ? <Line label="Operator" value={rupees(operatorCost)} /> : null}
                {transportCost ? <Line label="Delivery" value={rupees(transportCost)} /> : null}
                <Divider className="my-2" />
                <div className="flex items-center justify-between">
                  <dt className="text-[14px] font-medium">Total</dt>
                  <dd className="tnum text-[19px] font-semibold">{rupees(total)}</dd>
                </div>
              </dl>

              <Button
                className="w-full"
                onClick={book}
                disabled={booking || hours <= 0 || availability !== 'available'}
              >
                {booking ? 'Booking…' : 'Confirm booking'}
              </Button>

              {mine.length ? (
                <div className="rounded-lg bg-good-soft px-3.5 py-3 text-[12.5px] text-good">
                  <Wrench size={13} className="mr-1.5 inline" />
                  You have {mine.length} booking{mine.length > 1 ? 's' : ''} on this machine.
                  Overlapping slots are refused.
                </div>
              ) : null}
            </div>
          </Card>
        </div>
      </div>
    </>
  )
}

function BackLink() {
  return (
    <div className="px-5 pt-5 sm:px-8">
      <Link
        to="/app/equipment"
        className="inline-flex items-center gap-1.5 text-[13px] text-ink-soft hover:text-ink"
      >
        <ArrowLeft size={14} />
        All machinery
      </Link>
    </div>
  )
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-surface px-5 py-3.5">
      <div className="text-[11px] tracking-wide text-ink-faint uppercase">{label}</div>
      <div className="mt-1 text-[15px] font-semibold capitalize">{value}</div>
    </div>
  )
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <dt className="text-ink-soft">{label}</dt>
      <dd className="tnum">{value}</dd>
    </div>
  )
}

function Toggle({
  checked,
  onChange,
  label,
  hint,
  disabled,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  label: string
  hint?: string
  disabled?: boolean
}) {
  return (
    <label
      className={`flex items-start gap-2.5 rounded-lg border border-line px-3 py-2.5 ${
        disabled ? 'opacity-50' : 'cursor-pointer hover:border-ink-faint'
      }`}
    >
      <input
        type="checkbox"
        checked={checked && !disabled}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-4 w-4 accent-[var(--color-forest)]"
      />
      <span>
        <span className="block text-[13px] font-medium">{label}</span>
        {hint ? <span className="block text-[11.5px] text-ink-faint">{hint}</span> : null}
      </span>
    </label>
  )
}
