import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight, Info, Store, TriangleAlert, Truck, Users } from 'lucide-react'
import { PageHeader } from '@/layouts/AppShell'
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Divider,
  Empty,
  Field,
  Provenance,
  RiskBadge,
  Select,
  Skeleton,
} from '@/components/ui'
import { MapPanel, placeMarker, type MapMarker } from '@/components/MapPanel'
import { toast } from '@/components/Toaster'
import { useT } from '@/i18n'
import { useAccount } from '@/hooks/useAccount'
import { useLiveAsync } from '@/hooks/useAsync'
import { farmService } from '@/services/farm'
import { transportService } from '@/services/transport'
import { CROP_BY_ID } from '@/data/crops'
import { PRICE_SOURCE } from '@/data/prices'
import { MANDIS } from '@/data/geography'
import { POOL_PICKUP_CHARGE, POOL_RATE_PER_KG_KM } from '@/data/vehicles'
import { holdingLossPerDay, DAILY_MEAN_TEMPERATURE_C } from '@/engine/spoilage'
import { warmRoadDistances } from '@/engine/distance-cache'
import { cn, km, percent, rupees, weight } from '@/lib/utils'
import type { CandidateMandi, TransportType } from '@/types/domain'

/**
 * Choosing where to send a lot, and how.
 *
 * The order matters and is fixed by docs/adr/0008: transport type first,
 * because it changes the price model, which changes Net Realization, which
 * changes which mandi wins. A screen that ranked mandis once and then offered a
 * transport type would be showing a ranking computed for the other choice.
 */

const WINDOW_CHOICES = [1, 2, 3, 4, 5]

export function MandiCompare() {
  const { t } = useT()
  const { account } = useAccount()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()

  const [windowDays, setWindowDays] = useState(2)
  const [type, setType] = useState<TransportType>('pool')
  const [publishing, setPublishing] = useState<string | null>(null)

  const { data: lots } = useLiveAsync(
    () => (account ? farmService.lotsOf(account.id) : Promise.resolve([])),
    [account?.id],
  )

  const sendable = useMemo(
    () => (lots ?? []).filter((l) => l.status === 'planned' || l.status === 'seeking-transport'),
    [lots],
  )

  const lotId = params.get('lot') ?? sendable[0]?.id ?? ''
  const lot = sendable.find((l) => l.id === lotId) ?? sendable[0]
  const crop = lot ? CROP_BY_ID.get(lot.cropId) : undefined

  const { data: comparison, loading } = useLiveAsync(
    () =>
      lot
        ? transportService.compareMandis(lot.id, { windowDays })
        : Promise.resolve({ dedicated: [], pool: [] }),
    [lot?.id, windowDays],
  )

  const candidates = comparison ? comparison[type] : []
  const bestDedicated = comparison?.dedicated[0]
  const bestPool = comparison?.pool[0]

  const lossPerDay = crop ? holdingLossPerDay(crop, DAILY_MEAN_TEMPERATURE_C) : 0
  const noneServed = candidates.length > 0 && candidates.every((c) => !c.served)

  // Measured road distances for this pickup, if a Google key is configured.
  // Fire and forget: the ranking above already has an answer from the geometric
  // estimate, and a filled cache simply sharpens the next render.
  useEffect(() => {
    if (!lot) return
    void warmRoadDistances([lot.pickup], MANDIS.map((m) => m.place))
  }, [lot?.pickup.lat, lot?.pickup.lng])

  // The pickup, and every mandi being compared. The recommended route is drawn
  // over it so the distance being charged for is a thing you can look at.
  const mapMarkers: MapMarker[] = useMemo(() => {
    if (!lot) return []
    return [
      placeMarker(lot.pickup, 'you', lot.pickup.name),
      ...candidates.map((c) =>
        placeMarker(c.mandi.place, 'mandi', `${c.mandi.label} · ${rupees(c.netRealization)}`),
      ),
    ]
  }, [lot?.pickup.lat, lot?.pickup.lng, candidates])

  async function publish(candidate: CandidateMandi) {
    if (!lot) return
    setPublishing(candidate.mandi.id)
    try {
      await transportService.publishRequest({
        lotId: lot.id,
        destinationMandiId: candidate.mandi.id,
        transportType: type,
        windowDays: type === 'pool' ? windowDays : 0,
      })
      toast(`Sent to ${candidate.mandi.label}. Transporters can accept it now.`)
      navigate('/app/lots')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not publish', 'bad')
    } finally {
      setPublishing(null)
    }
  }

  if (!sendable.length) {
    return (
      <>
        <PageHeader title={t('Send to market')} subtitle={t('Where this lot earns you the most, after transport and spoilage.')} />
        <div className="px-5 sm:px-8">
          <Card>
            <Empty
              title={t('No lot ready to send')}
              detail="Add a harvest lot first. Everything on this screen is computed for a specific quantity of a specific crop."
              action={<Button onClick={() => navigate('/app/lots')}>Add a lot</Button>}
            />
          </Card>
        </div>
      </>
    )
  }

  return (
    <>
      <PageHeader
        title={t('Send to market')}
        subtitle={t('Best price minus what it costs to get there, and what the wait costs your crop.')}
      />

      <div className="space-y-4 px-5 pb-10 sm:px-8">
        <Card>
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Field label={t('Which lot')}>
              <Select
                value={lot?.id ?? ''}
                onChange={(e) => setParams({ lot: e.target.value })}
              >
                {sendable.map((l) => (
                  <option key={l.id} value={l.id}>
                    {CROP_BY_ID.get(l.cropId)?.label ?? l.cropId} · {weight(l.weightKg)} · {l.pickup.name}
                  </option>
                ))}
              </Select>
            </Field>

            <Field
              label={t('How long you will wait for a shared vehicle')}
              hint={
                crop
                  ? `Each extra day costs about ${percent(lossPerDay)} of this lot — roughly ${rupees(
                      lossPerDay * (lot?.weightKg ?? 0) * (bestPool?.price.pricePerKg ?? 0),
                    )}.`
                  : undefined
              }
            >
              <div className="flex gap-1.5">
                {WINDOW_CHOICES.map((d) => (
                  <button
                    key={d}
                    onClick={() => setWindowDays(d)}
                    className={cn(
                      'h-10 flex-1 rounded-[3px] border text-[13.5px] font-medium transition-colors',
                      windowDays === d
                        ? 'border-forest bg-forest text-canvas'
                        : 'border-line bg-surface text-ink-soft hover:border-ink-faint',
                    )}
                  >
                    {d}d
                  </button>
                ))}
              </div>
            </Field>
          </div>
        </Card>

        {lot ? (
          <MapPanel
            className="h-[220px] sm:h-[300px]"
            markers={mapMarkers}
            route={candidates.find((c) => c.recommended)?.route ?? null}
          />
        ) : null}

        {loading && !comparison ? (
          <Skeleton className="h-40 w-full" />
        ) : (
          <TypeChoice
            type={type}
            onChange={setType}
            dedicated={bestDedicated}
            pool={bestPool}
            windowDays={windowDays}
          />
        )}

        <div className="space-y-3">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-[15px] font-semibold tracking-tight text-ink">
              {t('Markets ranked by what you keep')}
            </h2>
            <Provenance>Prices: Agmarknet {PRICE_SOURCE.arrivalDate}</Provenance>
          </div>

          {noneServed && candidates.length ? (
            <p className="border-l-2 border-line-strong pl-3.5 text-[12.5px] leading-relaxed text-ink-soft">
              {t('No transporter runs a lane to any of these yet. You can still publish — the request waits until one does, and an unserved route with requests behind it is exactly what pulls a transporter in.')}
            </p>
          ) : null}

          {loading && !comparison
            ? [0, 1, 2].map((i) => <Skeleton key={i} className="h-32 w-full" />)
            : candidates.map((c) => (
                <CandidateCard
                  key={c.mandi.id}
                  candidate={c}
                  type={type}
                  busy={publishing === c.mandi.id}
                  showUnservedNote={!noneServed}
                  onSend={() => publish(c)}
                />
              ))}

          {!loading && !candidates.length ? (
            <Card>
              <Empty
                title={t('No mandi is trading this crop today')}
                detail={`The Agmarknet snapshot for ${PRICE_SOURCE.arrivalDate} has no price for it, so there is nothing honest to rank.`}
              />
            </Card>
          ) : null}
        </div>
      </div>
    </>
  )
}

/**
 * Both prices, always, with the cheaper one marked.
 *
 * Pool is not a discount - it is the option for a lot that cannot fill a
 * vehicle, and above roughly two thirds of one it costs more (docs/adr/0007).
 * Hiding that, or capping pool at the dedicated price, would be the platform
 * protecting a claim rather than the farmer protecting their money.
 */
function TypeChoice({
  type,
  onChange,
  dedicated,
  pool,
  windowDays,
}: {
  type: TransportType
  onChange: (t: TransportType) => void
  dedicated?: CandidateMandi
  pool?: CandidateMandi
  windowDays: number
}) {
  const { t } = useT()
  if (!dedicated || !pool) return null

  const poolWins = pool.netRealization >= dedicated.netRealization
  const gap = Math.abs(pool.netRealization - dedicated.netRealization)

  return (
    <Card>
      <CardHeader
        title={t('How you want it moved')}
        subtitle={t('Compared on what you keep, not on what the vehicle costs.')}
      />
      <div className="grid gap-3 px-5 pb-4 sm:grid-cols-2">
        <TypeOption
          active={type === 'dedicated'}
          onClick={() => onChange('dedicated')}
          icon={<Truck size={17} />}
          title={t('Dedicated')}
          price={dedicated.transportCost}
          net={dedicated.netRealization}
          best={!poolWins}
          lines={[
            t('Your lot alone, leaving as soon as a transporter takes it.'),
            t('You pay for the whole vehicle whether you fill it or not.'),
          ]}
        />
        <TypeOption
          active={type === 'pool'}
          onClick={() => onChange('pool')}
          icon={<Users size={17} />}
          title={t('Pool')}
          price={pool.transportCost}
          net={pool.netRealization}
          best={poolWins}
          lines={[
            `Shares a vehicle going the same way, leaving within ${windowDays} ${windowDays === 1 ? 'day' : 'days'}.`,
            t('A pickup charge plus your weight over your distance — nobody else’s.'),
          ]}
        />
      </div>
      <Divider />
      <div className="flex items-start gap-2.5 px-5 py-3.5">
        <Info size={15} className="mt-0.5 shrink-0 text-ink-faint" />
        <p className="text-[12.5px] leading-relaxed text-ink-soft">
          {poolWins ? (
            <>
              Pooling leaves you <strong className="text-ink">{rupees(gap)}</strong> better off here, even
              after the {windowDays}-day wait costs you some of the crop.
            </>
          ) : (
            <>
              A dedicated vehicle leaves you <strong className="text-ink">{rupees(gap)}</strong> better off
              here. Pooling saves {rupees(Math.max(0, dedicated.transportCost - pool.transportCost))} on
              transport, but the {windowDays}-day wait costs more than that in spoilage.
            </>
          )}{' '}
          Pool is {rupees(POOL_PICKUP_CHARGE)} for the vehicle coming to your gate, plus{' '}
          {rupees(POOL_RATE_PER_KG_KM, { decimals: true })} per kg per km for the distance.
        </p>
      </div>
    </Card>
  )
}

function TypeOption({
  active,
  onClick,
  icon,
  title,
  price,
  net,
  best,
  lines,
}: {
  active: boolean
  onClick: () => void
  icon: React.ReactNode
  title: string
  price: number
  net: number
  best: boolean
  lines: string[]
}) {
  const { t } = useT()
  return (
    <button
      onClick={onClick}
      className={cn(
        'rounded-[4px] border p-4 text-left transition-all',
        active ? 'border-forest bg-leaf-soft/40 ring-2 ring-forest/15' : 'border-line bg-surface hover:border-ink-faint',
      )}
    >
      <div className="flex items-center gap-2">
        <span className={cn('text-ink-soft', active && 'text-forest')}>{icon}</span>
        <span className="text-[14px] font-semibold text-ink">{title}</span>
        {best ? <Badge tone="good">{t('Nets you more')}</Badge> : null}
      </div>
      <div className="tnum mt-3 text-[22px] leading-none font-semibold tracking-tight text-ink">
        {rupees(price)}
      </div>
      <div className="mt-1 text-[12.5px] text-ink-soft">
        {t('Transport')} · {t('you keep')} <span className="tnum font-medium text-ink">{rupees(net)}</span>
      </div>
      <ul className="mt-3 space-y-1">
        {lines.map((l) => (
          <li key={l} className="text-[12px] leading-snug text-ink-faint">
            {l}
          </li>
        ))}
      </ul>
    </button>
  )
}

function CandidateCard({
  candidate,
  type,
  busy,
  showUnservedNote,
  onSend,
}: {
  candidate: CandidateMandi
  type: TransportType
  busy: boolean
  /** Suppressed when nothing is served: the note above the list says it once. */
  showUnservedNote: boolean
  onSend: () => void
}) {
  const { t } = useT()
  const [open, setOpen] = useState(false)

  return (
    <Card className={cn(candidate.recommended && 'ring-2 ring-forest/20')}>
      <div className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Store size={15} className="shrink-0 text-ink-faint" />
              <h3 className="text-[15px] font-semibold tracking-tight text-ink">
                {candidate.mandi.label}
              </h3>
              {candidate.recommended ? <Badge tone="forest">{t('Best for you')}</Badge> : null}
              <RiskBadge level={candidate.spoilage.riskLevel} />
            </div>
            <p className="mt-1 text-[12.5px] text-ink-soft">
              {km(candidate.route.distanceKm)} · {rupees(candidate.price.pricePerKg, { decimals: true })}/kg
              {candidate.waitDays > 0 ? ` · leaves within ${candidate.waitDays} days` : ' · leaves today'}
            </p>
          </div>
          <div className="text-right">
            <div className="tnum text-[22px] leading-none font-semibold tracking-tight text-ink">
              {rupees(candidate.netRealization)}
            </div>
            <div className="text-[11.5px] text-ink-faint">{t('you keep')}</div>
          </div>
        </div>

        {!candidate.served && showUnservedNote ? (
          <p className="mt-3 flex items-center gap-1.5 text-[12px] text-ink-faint">
            <TriangleAlert size={12.5} className="shrink-0" />
            {t('No transporter runs a lane here yet.')}
          </p>
        ) : null}

        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          <Figure label={t('Sale value')} value={rupees(candidate.grossRevenue)} />
          <Figure label={t('Transport')} value={`− ${rupees(candidate.transportCost)}`} />
          <Figure
            label={t('Spoilage')}
            value={`− ${rupees(candidate.lossValue)}`}
            hint={percent(candidate.spoilage.spoilage)}
          />
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button onClick={onSend} disabled={busy}>
            {busy ? 'Sending…' : `Send here by ${type === 'pool' ? 'pool' : 'dedicated'}`}
            <ArrowRight size={15} />
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setOpen((v) => !v)}>
            {t(open ? 'Hide the working' : 'Show the working')}
          </Button>
        </div>

        {open ? (
          <div className="mt-4 space-y-2 border-t border-line pt-4">
            {candidate.spoilage.factors
              .filter((f) => f.contribution > 0)
              .map((f) => (
                <div key={f.label} className="flex items-baseline justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[13px] font-medium text-ink">{f.label}</div>
                    <div className="text-[11.5px] leading-snug text-ink-faint">{f.detail}</div>
                  </div>
                  <span className="tnum shrink-0 text-[12.5px] text-ink-soft">
                    {percent(f.contribution, 2)}
                  </span>
                </div>
              ))}
            <Provenance className="pt-1">
              Modal price from Agmarknet {candidate.price.arrivalDate}. Spoilage is modelled from published
              post-harvest loss figures; the waiting component is attributed rather than published — see
              docs/adr/0008. Route distance is estimated from coordinates.
            </Provenance>
          </div>
        ) : null}
      </div>
    </Card>
  )
}

function Figure({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-[3px] bg-mist/70 px-2 py-2.5">
      <div className="text-[11px] font-medium tracking-wide text-ink-faint uppercase">{label}</div>
      <div className="tnum mt-1 text-[14px] font-semibold text-ink">{value}</div>
      {hint ? <div className="text-[11px] text-ink-faint">{hint}</div> : null}
    </div>
  )
}
