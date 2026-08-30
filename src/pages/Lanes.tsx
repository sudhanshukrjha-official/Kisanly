import { useState } from 'react'
import { MapPin, Plus, Route, Trash2 } from 'lucide-react'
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
import { toast } from '@/components/Toaster'
import { useT } from '@/i18n'
import { useAccount } from '@/hooks/useAccount'
import { useLiveAsync } from '@/hooks/useAsync'
import { accountService } from '@/services/accounts'
import { transportService } from '@/services/transport'
import { MANDIS, MANDI_BY_ID, VILLAGES } from '@/data/geography'
import { weight } from '@/lib/utils'
import type { Lane } from '@/types/domain'

/**
 * What a transporter runs.
 *
 * A lane is a standing declaration - a base, a destination, a vehicle and how
 * far they will go to collect. Requests reach a transporter through a lane and
 * never through a broadcast to everybody: without a declared destination there
 * is no pooling at all, because pooling is several farmers heading for the same
 * place (docs/adr/0007).
 */

const RADIUS_CHOICES = [10, 15, 20, 25, 35]

export function Lanes() {
  const { t } = useT()
  const { account } = useAccount()
  const [adding, setAdding] = useState(false)

  const { data: lanes, loading, reload } = useLiveAsync(
    () => (account ? transportService.lanesOf(account.id) : Promise.resolve([])),
    [account?.id],
  )
  const { data: vehicles } = useLiveAsync(
    () => (account ? accountService.vehiclesOf(account.id) : Promise.resolve([])),
    [account?.id],
  )

  return (
    <>
      <PageHeader
        title={t('My lanes')}
        subtitle={t('Where you start, where you run to, and how far you will go to collect.')}
        action={
          <Button onClick={() => setAdding((v) => !v)} disabled={!vehicles?.length}>
            <Plus size={16} />
            {t('Add a lane')}
          </Button>
        }
      />

      <div className="space-y-4 px-5 pb-10 sm:px-8">
        {adding && account && vehicles?.length ? (
          <AddLaneForm
            transporterId={account.id}
            vehicles={vehicles}
            defaultBase={account.place.name}
            onDone={() => {
              setAdding(false)
              reload()
            }}
          />
        ) : null}

        {loading && !lanes ? (
          <Skeleton className="h-28 w-full" />
        ) : lanes?.length ? (
          <div className="space-y-3">
            {lanes.map((lane) => (
              <LaneCard
                key={lane.id}
                lane={lane}
                vehicleLabel={
                  vehicles?.find((v) => v.id === lane.vehicleId)
                    ? `${vehicles.find((v) => v.id === lane.vehicleId)!.label} · ${
                        vehicles.find((v) => v.id === lane.vehicleId)!.registration
                      }`
                    : 'Vehicle'
                }
                capacityKg={vehicles?.find((v) => v.id === lane.vehicleId)?.capacityKg ?? 0}
                onChanged={reload}
              />
            ))}
          </div>
        ) : (
          <Card>
            <Empty
              title={t('No lanes yet')}
              detail={
                vehicles?.length
                  ? 'Declare where you run. Farmers sending lots to that mandi will reach you, and pooled loads will start stacking up on the vehicle.'
                  : 'Register a vehicle first — a lane is a vehicle running somewhere.'
              }
              action={
                vehicles?.length ? <Button onClick={() => setAdding(true)}>{t('Add your first lane')}</Button> : null
              }
            />
          </Card>
        )}
      </div>
    </>
  )
}

function LaneCard({
  lane,
  vehicleLabel,
  capacityKg,
  onChanged,
}: {
  lane: Lane
  vehicleLabel: string
  capacityKg: number
  onChanged: () => void
}) {
  const { t } = useT()
  const [busy, setBusy] = useState(false)
  const mandi = MANDI_BY_ID.get(lane.destinationMandiId)

  async function toggle() {
    setBusy(true)
    try {
      await transportService.setLaneActive(lane.id, !lane.active)
      onChanged()
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    setBusy(true)
    try {
      await transportService.deleteLane(lane.id)
      toast('Lane removed')
      onChanged()
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not remove', 'bad')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card>
      <div className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Route size={15} className="shrink-0 text-ink-faint" />
              <h3 className="text-[15px] font-semibold tracking-tight text-ink">
                {lane.base.name} → {mandi?.label ?? lane.destinationMandiId}
              </h3>
              <Badge tone={lane.active ? 'good' : 'neutral'}>{t(lane.active ? 'Active' : 'Paused')}</Badge>
            </div>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12.5px] text-ink-soft">
              <span>{vehicleLabel}</span>
              <span className="text-ink-faint">·</span>
              <span>{weight(capacityKg)} capacity</span>
              <span className="text-ink-faint">·</span>
              <span className="inline-flex items-center gap-1">
                <MapPin size={12} />
                collects within {lane.collectionRadiusKm} km
              </span>
            </p>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" onClick={toggle} disabled={busy}>
              {t(lane.active ? 'Pause' : 'Resume')}
            </Button>
            <Button size="sm" variant="ghost" onClick={remove} disabled={busy} title="Remove lane">
              <Trash2 size={15} />
            </Button>
          </div>
        </div>
        <Provenance className="mt-3">
          Pooled requests reach you only when they are going to this mandi. A dedicated hire can come from
          anyone inside the radius, wherever they are sending it.
        </Provenance>
      </div>
    </Card>
  )
}

function AddLaneForm({
  transporterId,
  vehicles,
  defaultBase,
  onDone,
}: {
  transporterId: string
  vehicles: { id: string; label: string; registration: string; capacityKg: number }[]
  defaultBase: string
  onDone: () => void
}) {
  const { t } = useT()
  const [vehicleId, setVehicleId] = useState(vehicles[0]?.id ?? '')
  const [baseName, setBaseName] = useState(defaultBase)
  const [destinationMandiId, setDestinationMandiId] = useState(MANDIS[0].id)
  const [radius, setRadius] = useState(20)
  const [busy, setBusy] = useState(false)

  async function submit() {
    setBusy(true)
    try {
      const base = VILLAGES.find((v) => v.name === baseName) ?? VILLAGES[0]
      await transportService.createLane({
        transporterId,
        vehicleId,
        base,
        destinationMandiId,
        collectionRadiusKm: radius,
      })
      toast('Lane added. Matching requests will appear in Requests.')
      onDone()
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not add the lane', 'bad')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card>
      <CardHeader title={t('Add a lane')} subtitle={t('Requests reach you through this.')} />
      <div className="grid gap-4 px-5 pb-5 sm:grid-cols-2">
        <Field label={t('Vehicle')}>
          <Select value={vehicleId} onChange={(e) => setVehicleId(e.target.value)}>
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label} · {v.registration} · {weight(v.capacityKg)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('Base')} hint={t('Where you start from. Selectable for now; a pin comes later.')}>
          <Select value={baseName} onChange={(e) => setBaseName(e.target.value)}>
            {VILLAGES.map((v) => (
              <option key={v.name} value={v.name}>
                {v.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('Destination mandi')}>
          <Select
            value={destinationMandiId}
            onChange={(e) => setDestinationMandiId(e.target.value)}
          >
            {MANDIS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('How far you will collect from')}>
          <div className="flex gap-1.5">
            {RADIUS_CHOICES.map((r) => (
              <button
                key={r}
                onClick={() => setRadius(r)}
                className={
                  radius === r
                    ? 'h-10 flex-1 rounded-[3px] border border-forest bg-forest text-[13px] font-medium text-canvas'
                    : 'h-10 flex-1 rounded-[3px] border border-line bg-surface text-[13px] font-medium text-ink-soft hover:border-ink-faint'
                }
              >
                {r}
              </button>
            ))}
          </div>
        </Field>
        <div className="sm:col-span-2">
          <Button onClick={submit} disabled={busy || !vehicleId}>
            {busy ? t('Adding') + '…' : t('Add lane')}
          </Button>
        </div>
      </div>
    </Card>
  )
}

export function AddVehicleInline({ transporterId, onDone }: { transporterId: string; onDone: () => void }) {
  const [registration, setRegistration] = useState('')
  const [busy, setBusy] = useState(false)

  return (
    <div className="flex flex-wrap items-end gap-2">
      <Field label="Vehicle registration">
        <TextInput value={registration} onChange={(e) => setRegistration(e.target.value)} />
      </Field>
      <Button
        disabled={busy}
        onClick={async () => {
          setBusy(true)
          try {
            await accountService.addVehicle(transporterId, { kind: 'mini-truck', registration })
            toast('Vehicle added')
            onDone()
          } catch (e) {
            toast(e instanceof Error ? e.message : 'Could not add', 'bad')
          } finally {
            setBusy(false)
          }
        }}
      >
        Add vehicle
      </Button>
    </div>
  )
}
