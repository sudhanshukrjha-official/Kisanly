import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Clock, Plus, Sprout, Trash2, Truck, Users } from 'lucide-react'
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
import { farmService } from '@/services/farm'
import { transportService } from '@/services/transport'
import { CROPS, CROP_BY_ID } from '@/data/crops'
import { VILLAGES, MANDI_BY_ID } from '@/data/geography'
import { day, rupees, weight } from '@/lib/utils'
import type { HarvestLot, LotStatus, TransportRequest } from '@/types/domain'

/**
 * The farmer's lots, and what has happened to each one.
 *
 * Choosing a market and a transport type happens on the Send to market screen,
 * because that decision needs the whole ranking in front of it. This screen is
 * where lots are created and where their state is honest: published, taken by
 * somebody, or still waiting.
 */

const STATUS_LABEL: Record<LotStatus, string> = {
  planned: 'Not sent yet',
  'seeking-transport': 'Waiting for a transporter',
  booked: 'Transporter assigned',
  'in-transit': 'On its way',
  delivered: 'Delivered',
}

export function MyLots() {
  const { t } = useT()
  const { account } = useAccount()
  const navigate = useNavigate()
  const [adding, setAdding] = useState(false)

  const { data: lots, loading, reload } = useLiveAsync(
    () => (account ? farmService.lotsOf(account.id) : Promise.resolve([])),
    [account?.id],
  )
  const { data: requests } = useLiveAsync(
    () => (account ? transportService.requestsOf(account.id) : Promise.resolve([])),
    [account?.id],
  )

  const requestFor = (lotId: string) =>
    (requests ?? []).find((r) => r.lotId === lotId && r.status !== 'cancelled')

  return (
    <>
      <PageHeader
        title={t('My lots')}
        subtitle={t('Everything you have to move. A lot is one crop, one quantity, one pickup.')}
        action={
          <Button onClick={() => setAdding((v) => !v)}>
            <Plus size={16} />
            {t('Add a lot')}
          </Button>
        }
      />

      <div className="space-y-4 px-5 pb-10 sm:px-8">
        {adding ? (
          <AddLotForm
            farmerId={account?.id ?? ''}
            defaultVillage={account?.place.name ?? VILLAGES[0].name}
            onDone={() => {
              setAdding(false)
              reload()
            }}
          />
        ) : null}

        {loading && !lots ? (
          <Skeleton className="h-32 w-full" />
        ) : lots?.length ? (
          <div className="space-y-3">
            {lots.map((lot) => (
              <LotCard
                key={lot.id}
                lot={lot}
                request={requestFor(lot.id)}
                onSend={() => navigate(`/app/mandis?lot=${lot.id}`)}
                onChanged={reload}
              />
            ))}
          </div>
        ) : (
          <Card>
            <Empty
              title={t('No lots yet')}
              detail={t('Add what you have harvested or are about to. Kisanly works out where it is worth the most once it knows the crop, the weight and where it is.')}
              action={<Button onClick={() => setAdding(true)}>{t('Add your first lot')}</Button>}
            />
          </Card>
        )}
      </div>
    </>
  )
}

function LotCard({
  lot,
  request,
  onSend,
  onChanged,
}: {
  lot: HarvestLot
  request?: TransportRequest
  onSend: () => void
  onChanged: () => void
}) {
  const { t } = useT()
  const crop = CROP_BY_ID.get(lot.cropId)
  const [busy, setBusy] = useState(false)

  async function remove() {
    setBusy(true)
    try {
      await farmService.deleteLot(lot.id)
      toast('Lot removed')
      onChanged()
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not remove', 'bad')
    } finally {
      setBusy(false)
    }
  }

  async function cancel() {
    if (!request) return
    setBusy(true)
    try {
      await transportService.cancelRequest(request.id)
      toast('Request withdrawn')
      onChanged()
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not withdraw', 'bad')
    } finally {
      setBusy(false)
    }
  }

  const mandi = request ? MANDI_BY_ID.get(request.destinationMandiId) : undefined

  return (
    <Card>
      <div className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Sprout size={15} className="shrink-0 text-ink-faint" />
              <h3 className="text-[15px] font-semibold tracking-tight text-ink">
                {crop?.label ?? lot.cropId}
              </h3>
              <Badge tone={lot.status === 'planned' ? 'neutral' : 'good'}>
                {t(STATUS_LABEL[lot.status])}
              </Badge>
            </div>
            <p className="mt-1 text-[12.5px] text-ink-soft">
              {weight(lot.weightKg)} · {lot.pickup.name} · harvest {day(lot.harvestOn)}
            </p>
          </div>

          {lot.status === 'planned' ? (
            <div className="flex gap-2">
              <Button size="sm" onClick={onSend}>
                {t('Send to market')}
              </Button>
              <Button size="sm" variant="ghost" onClick={remove} disabled={busy} title="Remove lot">
                <Trash2 size={15} />
              </Button>
            </div>
          ) : null}
        </div>

        {request && request.status !== 'cancelled' ? (
          <div className="mt-4 rounded-[3px] border border-line bg-mist/70 p-3.5">
            <div className="flex flex-wrap items-center gap-2">
              {request.transportType === 'pool' ? (
                <Users size={14} className="text-ink-faint" />
              ) : (
                <Truck size={14} className="text-ink-faint" />
              )}
              <span className="text-[13px] font-medium text-ink">
                {t(request.transportType === 'pool' ? 'Pool' : 'Dedicated')} · {mandi?.label ?? '—'}
              </span>
              <span className="tnum text-[13px] text-ink-soft">{rupees(request.price)}</span>
              <Badge tone={request.status === 'accepted' ? 'good' : 'warn'}>
                {t(request.status === 'accepted' ? 'Transporter assigned' : 'Waiting for a transporter')}
              </Badge>
            </div>
            <p className="mt-2 flex items-center gap-1.5 text-[12px] text-ink-faint">
              <Clock size={13} />
              Must leave by {day(request.windowEnd)}
            </p>
            {request.status === 'open' || request.status === 'accepted' ? (
              <Button className="mt-3" size="sm" variant="secondary" onClick={cancel} disabled={busy}>
                {t('Withdraw')}
              </Button>
            ) : null}
            <Provenance className="mt-2">
              {t('This price is fixed. Transporters accept it or leave it — there is no haggling.')}
            </Provenance>
          </div>
        ) : null}
      </div>
    </Card>
  )
}

function AddLotForm({
  farmerId,
  defaultVillage,
  onDone,
}: {
  farmerId: string
  defaultVillage: string
  onDone: () => void
}) {
  const { t } = useT()
  const [cropId, setCropId] = useState(CROPS[0].id)
  const [weightKg, setWeightKg] = useState('400')
  const [harvestOn, setHarvestOn] = useState(() => new Date().toISOString().slice(0, 10))
  const [villageName, setVillageName] = useState(defaultVillage)
  const [busy, setBusy] = useState(false)

  async function submit() {
    setBusy(true)
    try {
      const pickup = VILLAGES.find((v) => v.name === villageName) ?? VILLAGES[0]
      await farmService.createLot({
        farmerId,
        cropId,
        weightKg: Number(weightKg),
        harvestOn: new Date(harvestOn).toISOString(),
        pickup,
      })
      toast('Lot added')
      onDone()
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not add the lot', 'bad')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card>
      <CardHeader title={t('Add a lot')} subtitle={t('What you have, how much, and where it is.')} />
      <div className="grid gap-4 px-5 pb-5 sm:grid-cols-2">
        <Field label={t('Crop')}>
          <Select value={cropId} onChange={(e) => setCropId(e.target.value)}>
            {CROPS.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('Quantity (kg)')}>
          <TextInput
            type="number"
            inputMode="numeric"
            value={weightKg}
            onChange={(e) => setWeightKg(e.target.value)}
          />
        </Field>
        <Field label={t('Harvest date')}>
          <TextInput type="date" value={harvestOn} onChange={(e) => setHarvestOn(e.target.value)} />
        </Field>
        <Field
          label={t('Pickup village')}
          hint={t('Selectable for now; a dropped pin comes later.')}
        >
          <Select value={villageName} onChange={(e) => setVillageName(e.target.value)}>
            {VILLAGES.map((v) => (
              <option key={v.name} value={v.name}>
                {v.name}
              </option>
            ))}
          </Select>
        </Field>
        <div className="sm:col-span-2">
          <Button onClick={submit} disabled={busy}>
            {busy ? t('Adding') + '…' : t('Add lot')}
          </Button>
        </div>
      </div>
    </Card>
  )
}
