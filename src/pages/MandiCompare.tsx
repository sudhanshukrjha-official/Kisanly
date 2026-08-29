import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Info, Thermometer } from 'lucide-react'
import { PageHeader } from '@/layouts/AppShell'
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Empty,
  FactorBar,
  Field,
  Provenance,
  RiskBadge,
  Select,
  Skeleton,
} from '@/components/ui'
import { MapPanel, placeMarker } from '@/components/MapPanel'
import { useLiveAsync } from '@/hooks/useAsync'
import { useAccount } from '@/hooks/useAccount'
import { farmService } from '@/services/farm'
import { transportService } from '@/services/transport'
import { cropById, isPublishedFigure } from '@/data/crops'
import { PRICE_SOURCE } from '@/data/prices'
import { duration, hourLabel, km, percent, rupees, weight } from '@/lib/utils'

/**
 * Which mandi leaves the most in the farmer's hand. Every candidate is
 * evaluated end to end - its own route and its own spoilage - and ranked on
 * what survives the subtraction (docs/adr/0001).
 */
export function MandiCompare() {
  const { account } = useAccount()
  const [params] = useSearchParams()
  const { data: lots } = useLiveAsync(
    () => (account ? farmService.lotsOf(account.id) : Promise.resolve([])),
    [account?.id],
  )

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [dispatchHour, setDispatchHour] = useState(6)

  const lot = useMemo(() => {
    if (!lots?.length) return null
    const wanted = selectedId ?? params.get('lot')
    return lots.find((l) => l.id === wanted) ?? lots[0]
  }, [lots, selectedId, params])

  const { data: candidates, loading } = useLiveAsync(
    () => (lot ? transportService.rankMandisFor(lot, dispatchHour) : Promise.resolve([])),
    [lot?.id, lot?.weightKg, lot?.cropId, dispatchHour],
  )

  const best = candidates?.[0] ?? null
  const crop = lot ? cropById(lot.cropId) : null
  const dearest = candidates?.length
    ? [...candidates].sort((a, b) => b.price.pricePerKg - a.price.pricePerKg)[0]
    : null
  const priceLeaderLoses = best && dearest && best.mandi.id !== dearest.mandi.id

  if (!lots?.length) {
    return (
      <>
        <PageHeader title="Compare Mandis" />
        <div className="px-5 sm:px-8">
          <Card>
            <Empty
              title="Add a lot first"
              detail="The comparison is for a specific quantity of a specific crop — that is what decides whether a distant mandi is worth the trip."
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
        title="Compare Mandis"
        subtitle="Not the highest price — the most left after the trip and the spoilage."
      />

      <div className="space-y-5 px-5 pb-8 sm:px-8">
        <Card>
          <div className="grid gap-4 px-5 py-5 sm:grid-cols-2">
            <Field label="Lot">
              <Select
                value={lot?.id ?? ''}
                onChange={(e) => setSelectedId(e.target.value)}
              >
                {lots.map((l) => (
                  <option key={l.id} value={l.id}>
                    {weight(l.weightKg)} {cropById(l.cropId).label.toLowerCase()} · {l.pickup.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Dispatch time" hint="Later in the day means a hotter journey">
              <Select value={dispatchHour} onChange={(e) => setDispatchHour(Number(e.target.value))}>
                {[4, 5, 6, 7, 8, 9, 10, 12, 14, 16].map((h) => (
                  <option key={h} value={h}>
                    {hourLabel(h)}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
        </Card>

        {loading || !best || !lot || !crop ? (
          <Card className="space-y-3 p-6">
            <Skeleton className="h-4 w-52" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-[220px] w-full" />
          </Card>
        ) : (
          <>
            <Card className="overflow-hidden">
              <CardHeader
                title={`Recommended: ${best.mandi.label}`}
                subtitle={
                  priceLeaderLoses
                    ? `${dearest!.mandi.label} pays more per kilo and still leaves you ${rupees(best.netRealization - dearest!.netRealization)} worse off`
                    : 'Today this is also the mandi paying the most per kilo'
                }
                action={<Badge tone="forest">Rank 1 of {candidates!.length}</Badge>}
              />
              <div className="grid gap-px border-y border-line bg-line sm:grid-cols-4">
                <Fact label="Gross" value={rupees(best.grossRevenue)} />
                <Fact
                  label="Transport"
                  value={`− ${rupees(best.transportCost)}`}
                  hint={best.transportIsEstimate ? 'hire-rate estimate' : 'agreed price'}
                />
                <Fact
                  label="Expected loss"
                  value={`− ${rupees(best.lossValue)}`}
                  hint={percent(best.spoilage.spoilage)}
                />
                <Fact label="You keep" value={rupees(best.netRealization)} strong />
              </div>
              <div className="px-5 py-4">
                <Provenance>
                  {best.transportIsEstimate
                    ? 'Transport is estimated from a published hire rate for the smallest vehicle that fits this lot. Publish the lot and a transporter’s quote replaces the estimate.'
                    : 'Transport is the price actually agreed with your transporter.'}
                </Provenance>
              </div>
            </Card>

            <Card>
              <CardHeader
                title="Every mandi trading this crop today"
                subtitle="Each row computed for that row — its own route, its own spoilage"
                action={<Badge tone="neutral">Agmarknet {PRICE_SOURCE.arrivalDate}</Badge>}
              />
              <div className="overflow-x-auto px-5 pb-5">
                <table className="w-full min-w-[600px] text-[13px]">
                  <thead>
                    <tr className="border-b border-line text-left text-[11px] tracking-wide text-ink-faint uppercase">
                      <th className="pb-2 font-medium">Mandi</th>
                      <th className="pb-2 text-right font-medium">₹/kg</th>
                      <th className="pb-2 text-right font-medium">Distance</th>
                      <th className="pb-2 text-right font-medium">Transport</th>
                      <th className="pb-2 text-right font-medium">Spoilage</th>
                      <th className="pb-2 text-right font-medium">Net</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {candidates!.map((c) => (
                      <tr key={c.mandi.id} className={c.recommended ? 'bg-leaf-soft/60' : undefined}>
                        <td className="py-2.5 pr-2">
                          <div className="font-medium">{c.mandi.label}</div>
                          <div className="text-[11.5px] text-ink-faint">{c.mandi.district}</div>
                        </td>
                        <td className="tnum py-2.5 text-right">{c.price.pricePerKg.toFixed(2)}</td>
                        <td className="tnum py-2.5 text-right text-ink-soft">
                          {km(c.route.distanceKm)}
                        </td>
                        <td className="tnum py-2.5 text-right text-ink-soft">
                          −{rupees(c.transportCost)}
                        </td>
                        <td className="tnum py-2.5 text-right text-ink-soft">
                          {percent(c.spoilage.spoilage)}
                        </td>
                        <td className="tnum py-2.5 text-right font-semibold">
                          {rupees(c.netRealization)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="mt-3 flex items-start gap-2">
                  <Info size={14} className="mt-0.5 shrink-0 text-ink-faint" />
                  <Provenance>
                    Transport cost depends on the route; the route depends on which mandi you pick;
                    spoilage depends on how long the route takes. None can be worked out first, so
                    each candidate is run end to end rather than approximated.
                  </Provenance>
                </div>
              </div>
            </Card>

            <div className="grid gap-5 lg:grid-cols-2">
              <Card className="overflow-hidden">
                <CardHeader title="The run" subtitle={`${km(best.route.distanceKm)} · ${duration(best.route.durationMin)}`} />
                <div className="px-5 pb-5">
                  <MapPanel
                    className="h-[300px]"
                    route={best.route}
                    markers={[
                      placeMarker(lot.pickup, 'you', 'Your pickup'),
                      placeMarker(best.mandi.place, 'mandi', best.mandi.label),
                    ]}
                  />
                </div>
              </Card>

              <Card>
                <CardHeader
                  title="Post-harvest risk"
                  subtitle={`${crop.label} over ${duration(best.route.durationMin)} at ${Math.round(best.spoilage.temperatureC)}°C`}
                  action={<RiskBadge level={best.spoilage.riskLevel} />}
                />
                <div className="px-5 pb-5">
                  <div className="flex items-baseline gap-2">
                    <span className="tnum text-[30px] leading-none font-semibold">
                      {percent(best.spoilage.spoilage)}
                    </span>
                    <span className="text-[13px] text-ink-soft">
                      of the lot, worth {rupees(best.lossValue)}
                    </span>
                  </div>
                  <div className="mt-4">
                    {best.spoilage.factors.map((f) => (
                      <FactorBar
                        key={f.label}
                        label={f.label}
                        detail={f.detail}
                        fraction={f.contribution / Math.max(best.spoilage.spoilage, 0.0001)}
                        weightHint={percent(Math.max(0, f.contribution), 2)}
                      />
                    ))}
                  </div>
                  <div className="mt-4 flex items-start gap-2 rounded-lg bg-canvas px-3.5 py-3">
                    <Thermometer size={15} className="mt-0.5 shrink-0 text-ink-faint" />
                    <div className="text-[12.5px] leading-relaxed text-ink-soft">
                      {best.spoilage.advice.join(' ')}
                    </div>
                  </div>
                  <Provenance className="mt-3">
                    Whole-chain loss for {crop.label.toLowerCase()}:{' '}
                    {crop.perishability.publishedAnnualLossPct}% —{' '}
                    {isPublishedFigure(crop) ? 'a published figure. ' : 'an estimate. '}
                    {crop.perishability.source}.
                  </Provenance>
                </div>
              </Card>
            </div>

            <Link to="/app/lots">
              <Button>Ask for transport to {best.mandi.label}</Button>
            </Link>
          </>
        )}
      </div>
    </>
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
