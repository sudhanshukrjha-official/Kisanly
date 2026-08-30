import { useState } from 'react'
import { CalendarClock, CheckCircle2, MapPin, Truck, Users } from 'lucide-react'
import { PageHeader } from '@/layouts/AppShell'
import {
  Badge,
  Button,
  Card,
  Divider,
  Empty,
  Field,
  Provenance,
  Skeleton,
  TextInput,
} from '@/components/ui'
import { toast } from '@/components/Toaster'
import { useT } from '@/i18n'
import { useAccount } from '@/hooks/useAccount'
import { useLiveAsync } from '@/hooks/useAsync'
import { transportService } from '@/services/transport'
import { CROP_BY_ID } from '@/data/crops'
import { MANDI_BY_ID } from '@/data/geography'
import { cn, day, km, percent, rupees, weight } from '@/lib/utils'
import type { Trip, TripMember, TripStatus } from '@/types/domain'

/**
 * Trips, from both sides.
 *
 * A transporter sees the vehicle, what is on it and what it earns. A farmer
 * sees their own lot, at the price fixed when they published it - which
 * has not moved and will not, whoever else got on (docs/adr/0007).
 */

const STATUS_LABEL: Record<TripStatus, string> = {
  loading: 'Loading',
  departed: 'Collecting',
  'in-transit': 'On the road',
  delivered: 'Delivered',
}

const NEXT_ACTION: Record<TripStatus, string | null> = {
  loading: 'Send it off now',
  departed: 'All lots collected',
  'in-transit': 'Mark delivered',
  delivered: null,
}

export function Trips() {
  const { t } = useT()
  const { account } = useAccount()
  const isTransporter = account?.role === 'transporter'

  const { data: trips, loading, reload } = useLiveAsync(
    () =>
      account
        ? isTransporter
          ? transportService.tripsOfTransporter(account.id)
          : transportService.tripsOfFarmer(account.id)
        : Promise.resolve([]),
    [account?.id, isTransporter],
  )

  return (
    <>
      <PageHeader
        title={t('Trips')}
        subtitle={
          isTransporter
            ? t('Your vehicles, what is on them, and what each run earns.')
            : t('Where your lots are, and what you agreed to pay.')
        }
      />

      <div className="space-y-4 px-5 pb-10 sm:px-8">
        {loading && !trips ? (
          <Skeleton className="h-40 w-full" />
        ) : trips?.length ? (
          trips.map((trip) =>
            isTransporter ? (
              <TransporterTrip key={trip.id} trip={trip} onChanged={reload} />
            ) : (
              <FarmerTrip key={trip.id} trip={trip} farmerId={account!.id} onChanged={reload} />
            ),
          )
        ) : (
          <Card>
            <Empty
              title={t('No trips yet')}
              detail={
                isTransporter
                  ? 'Accept a request and the vehicle starts loading. It keeps loading until its departure deadline, then it goes.'
                  : 'Send a lot to market and a transporter will pick it up. The trip appears here once somebody accepts.'
              }
            />
          </Card>
        )}
      </div>
    </>
  )
}

function TripHeader({ trip }: { trip: Trip }) {
  const { t } = useT()
  const mandi = MANDI_BY_ID.get(trip.mandiId)
  const pooled = trip.transportType === 'pool'
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          {pooled ? (
            <Users size={15} className="shrink-0 text-ink-faint" />
          ) : (
            <Truck size={15} className="shrink-0 text-ink-faint" />
          )}
          <h3 className="text-[15px] font-semibold tracking-tight text-ink">
            To {mandi?.label ?? trip.mandiId}
          </h3>
          <Badge tone={trip.status === 'delivered' ? 'good' : 'neutral'}>
            {t(STATUS_LABEL[trip.status])}
          </Badge>
          <Badge tone={pooled ? 'neutral' : 'forest'}>{t(pooled ? 'Pool' : 'Dedicated')}</Badge>
        </div>
        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-ink-soft">
          <span>
            {trip.members.length} {trip.members.length === 1 ? 'lot' : 'lots'} ·{' '}
            {weight(trip.members.reduce((s, m) => s + m.weightKg, 0))} of {weight(trip.capacityKg)}
          </span>
          {trip.route.distanceKm > 0 ? <span>{km(trip.route.distanceKm)} route</span> : null}
        </p>
      </div>
    </div>
  )
}

function TransporterTrip({ trip, onChanged }: { trip: Trip; onChanged: () => void }) {
  const { t } = useT()
  const [busy, setBusy] = useState(false)
  const { data: economics } = useLiveAsync(() => transportService.economicsOf(trip.id), [trip.id])

  async function act() {
    setBusy(true)
    try {
      await transportService.advance(trip.id)
      onChanged()
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not update', 'bad')
    } finally {
      setBusy(false)
    }
  }

  const action = NEXT_ACTION[trip.status]

  return (
    <Card>
      <div className="p-5">
        <TripHeader trip={trip} />

        {trip.status === 'loading' ? (
          <p className="mt-2 flex items-center gap-1.5 text-[12.5px] text-ink-soft">
            <CalendarClock size={13} />
            Leaves by {day(trip.departBy)} — loaded or not.
          </p>
        ) : null}

        {economics ? (
          <div className="mt-4 grid grid-cols-3 gap-2 text-center">
            <Cell label={t('Earns')} value={rupees(economics.revenue)} />
            <Cell label={t('Costs')} value={rupees(economics.cost)} />
            <Cell
              label={t('Margin')}
              value={rupees(economics.margin)}
              tone={economics.margin >= 0 ? 'good' : 'bad'}
            />
          </div>
        ) : null}

        <Divider className="my-4" />

        <ul className="space-y-2">
          {trip.members.map((m) => (
            <li key={m.requestId} className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-[13px] text-ink">
                {m.farmerName} · {weight(m.weightKg)} {CROP_BY_ID.get(m.cropId)?.label ?? ''}
              </span>
              <span className="text-[12px] text-ink-faint">
                <MapPin size={11} className="mr-1 inline" />
                {m.pickup.name} · {km(m.distanceKm)} · <span className="tnum">{rupees(m.price)}</span>
              </span>
            </li>
          ))}
        </ul>

        {action ? (
          <Button className="mt-4" onClick={act} disabled={busy}>
            {busy ? t('Working…') : t(action)}
          </Button>
        ) : null}

        <Provenance className="mt-3">
          Each farmer pays their own weight over their own distance. The gap between that and what the
          route costs is yours, and so is the risk if it leaves half empty.
        </Provenance>
      </div>
    </Card>
  )
}

function FarmerTrip({
  trip,
  farmerId,
  onChanged,
}: {
  trip: Trip
  farmerId: string
  onChanged: () => void
}) {
  const { t } = useT()
  const mine = trip.members.filter((m) => m.farmerId === farmerId)

  return (
    <Card>
      <div className="p-5">
        <TripHeader trip={trip} />

        {trip.status === 'loading' ? (
          <p className="mt-2 flex items-center gap-1.5 text-[12.5px] text-ink-soft">
            <CalendarClock size={13} />
            {t('Leaves by {date}', { date: day(trip.departBy) })}
          </p>
        ) : null}

        <Divider className="my-4" />

        {mine.map((m) => (
          <div key={m.requestId} className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-[13.5px] font-medium text-ink">
                {weight(m.weightKg)} {CROP_BY_ID.get(m.cropId)?.label ?? ''} from {m.pickup.name}
              </span>
              <span className="tnum text-[15px] font-semibold text-ink">{rupees(m.price)}</span>
            </div>
            <Provenance>
              Fixed when you published, on {weight(m.weightKg)} over {km(m.distanceKm)}. It did not change
              when others joined, and it would not have changed if nobody had.
            </Provenance>

            {trip.status === 'delivered' ? (
              <ActualsForm trip={trip} member={m} onSaved={onChanged} />
            ) : null}
          </div>
        ))}
      </div>
    </Card>
  )
}

/**
 * What the farmer actually got.
 *
 * Optional and skippable - but it is the only thing that can check a
 * recommendation against reality, including the modelled crossover that decides
 * pool against dedicated (docs/adr/0008).
 */
function ActualsForm({
  trip,
  member,
  onSaved,
}: {
  trip: Trip
  member: TripMember
  onSaved: () => void
}) {
  const { t } = useT()
  const [price, setPrice] = useState(member.actualPricePerKg?.toString() ?? '')
  const [kg, setKg] = useState(member.actualWeightKg?.toString() ?? '')
  const [busy, setBusy] = useState(false)

  const recorded = member.actualPricePerKg !== undefined

  async function save() {
    setBusy(true)
    try {
      await transportService.recordActuals(trip.id, member.lotId, {
        pricePerKg: price ? Number(price) : undefined,
        weightKg: kg ? Number(kg) : undefined,
      })
      toast('Thanks — that is what checks the recommendation against reality.')
      onSaved()
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not save', 'bad')
    } finally {
      setBusy(false)
    }
  }

  if (recorded) {
    const gross = (member.actualPricePerKg ?? 0) * (member.actualWeightKg ?? member.weightKg)
    const shrink = member.actualWeightKg
      ? 1 - member.actualWeightKg / member.weightKg
      : 0
    return (
      <div className="rounded-[3px] bg-good-soft px-3.5 py-3">
        <div className="flex items-center gap-2 text-[13px] font-medium text-ink">
          <CheckCircle2 size={15} className="text-good" />
          Sold at {rupees(member.actualPricePerKg ?? 0, { decimals: true })}/kg
        </div>
        <p className="mt-1 text-[12px] text-ink-soft">
          {rupees(gross)} gross, less {rupees(member.price)} transport.
          {member.actualWeightKg
            ? ` ${percent(Math.max(0, shrink))} of the lot did not make it to sale.`
            : ''}
        </p>
      </div>
    )
  }

  return (
    <div className="rounded-[3px] border border-line bg-mist/70 p-3.5">
      <p className="text-[12.5px] font-medium text-ink">{t('What did you actually get? (optional)')}</p>
      <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
        <Field label={t('Price per kg')}>
          <TextInput
            type="number"
            inputMode="decimal"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
          />
        </Field>
        <Field label={t('Weight accepted (kg)')}>
          <TextInput
            type="number"
            inputMode="numeric"
            value={kg}
            onChange={(e) => setKg(e.target.value)}
          />
        </Field>
      </div>
      <Button className="mt-3" size="sm" variant="secondary" onClick={save} disabled={busy || !price}>
        {busy ? t('Saving…') : t('Record it')}
      </Button>
    </div>
  )
}

function Cell({
  label,
  value,
  tone = 'default',
}: {
  label: string
  value: string
  tone?: 'default' | 'good' | 'bad'
}) {
  return (
    <div className="rounded-[3px] bg-mist/70 px-2 py-2.5">
      <div className="text-[11px] font-medium tracking-wide text-ink-faint uppercase">{label}</div>
      <div
        className={cn(
          'tnum mt-1 text-[14px] font-semibold',
          tone === 'good' ? 'text-good' : tone === 'bad' ? 'text-bad' : 'text-ink',
        )}
      >
        {value}
      </div>
    </div>
  )
}
