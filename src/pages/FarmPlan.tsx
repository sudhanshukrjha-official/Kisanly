import { Link } from 'react-router-dom'
import { ArrowRight, Boxes, Sparkles } from 'lucide-react'
import { PageHeader } from '@/layouts/AppShell'
import { Badge, Button, Card, CardHeader, Provenance, Skeleton, Stat } from '@/components/ui'
import { MapPanel, placeMarker } from '@/components/MapPanel'
import { useLiveAsync } from '@/hooks/useAsync'
import { farmService } from '@/services/farm'
import { intelligenceService } from '@/services/intelligence'
import { clockTime, day, km, percent, rupees, weight } from '@/lib/utils'

/**
 * Where the modules stop being separate. Nothing new is computed here - this is
 * the transport recommendation, the spoilage assessment and the equipment match
 * for one HarvestLot, in the order the farmer will actually do them.
 */
export function FarmPlanPage() {
  const { data: lots } = useLiveAsync(() => farmService.myLots(), [])
  const lot = lots?.find((l) => l.status !== 'sold') ?? lots?.[0] ?? null
  const { data: plan, loading } = useLiveAsync(
    () => (lot ? intelligenceService.planFor(lot) : Promise.resolve(null)),
    [lot?.id, lot?.weightKg, lot?.cropId],
  )

  return (
    <>
      <PageHeader
        title="Farm Plan"
        subtitle="One lot, one chain of decisions: harvest, machinery, pooling, route, market, money."
      />

      <div className="space-y-5 px-5 pb-8 sm:px-8">
        {loading || !plan || !lot ? (
          <Card className="space-y-3 p-6">
            <Skeleton className="h-4 w-52" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-4/5" />
            <Skeleton className="h-[240px] w-full" />
          </Card>
        ) : (
          <>
            <Card className="overflow-hidden">
              <div className="flex flex-wrap items-start justify-between gap-4 px-5 pt-5">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-8 w-8 items-center justify-center rounded-lg bg-forest">
                    <Sparkles size={16} className="text-white" />
                  </span>
                  <div>
                    <h2 className="text-[15px] font-semibold tracking-tight">
                      {weight(lot.weightKg)} {plan.crop.label.toLowerCase()} · harvest{' '}
                      {day(lot.harvestOn)}
                    </h2>
                    <Provenance className="mt-0.5">
                      {plan.alternatives.length + 1} mandis evaluated end to end
                    </Provenance>
                  </div>
                </div>
                <Badge tone="forest">{plan.recommendation.mandi.label}</Badge>
              </div>

              <ol className="mt-5 border-t border-line">
                {plan.steps.map((step, i) => (
                  <li
                    key={step.title}
                    className="flex gap-4 border-b border-line px-5 py-3.5 last:border-b-0"
                  >
                    <div className="tnum w-[68px] shrink-0 text-[13px] font-medium text-ink-soft">
                      {clockTime(step.at)}
                    </div>
                    <div className="relative flex flex-col items-center">
                      <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-leaf" />
                      {i < plan.steps.length - 1 ? (
                        <span className="mt-1 w-px flex-1 bg-line" />
                      ) : null}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[14px] font-medium text-ink">{step.title}</div>
                      <div className="text-[12.5px] text-ink-soft">{step.detail}</div>
                    </div>
                  </li>
                ))}
              </ol>
            </Card>

            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <Stat label="Gross revenue" value={rupees(plan.grossRevenue)} />
              <Stat
                label="Transport"
                value={`− ${rupees(plan.recommendation.transportCost)}`}
                hint={
                  plan.recommendation.aggregation.partners.length
                    ? `Pooled with ${plan.recommendation.aggregation.partners.length}, saving ${rupees(plan.savingVsSolo)}`
                    : 'Running alone, no pooling partners'
                }
              />
              <Stat
                label="Expected loss"
                value={`− ${rupees(plan.recommendation.lossValue)}`}
                hint={`${percent(plan.recommendation.spoilage.spoilage)} of the lot`}
              />
              <Stat label="You keep" value={rupees(plan.netRealization)} tone="good" />
            </div>

            <div className="grid gap-5 lg:grid-cols-5">
              <Card className="overflow-hidden lg:col-span-3">
                <CardHeader
                  title="The run"
                  subtitle={`${km(plan.recommendation.route.distanceKm)} to ${plan.recommendation.mandi.label}`}
                />
                <div className="px-5 pb-5">
                  <MapPanel
                    className="h-[300px]"
                    route={plan.recommendation.route}
                    markers={[
                      placeMarker(lot.pickup, 'you', 'Your farm'),
                      ...plan.recommendation.aggregation.partners.map((p) =>
                        placeMarker(p.request.pickup, 'partner', p.farmerName),
                      ),
                      placeMarker(plan.recommendation.mandi.place, 'mandi', plan.recommendation.mandi.label),
                    ]}
                  />
                </div>
              </Card>

              <Card className="lg:col-span-2">
                <CardHeader
                  title="Machinery for the harvest"
                  subtitle="Matched for the morning of the harvest"
                />
                <div className="px-5 pb-5">
                  {plan.equipment ? (
                    <>
                      <div className="flex items-start gap-3">
                        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-earth-soft">
                          <Boxes size={17} className="text-earth" />
                        </span>
                        <div className="min-w-0">
                          <div className="text-[14.5px] font-semibold">
                            {plan.equipment.listing.brand} {plan.equipment.listing.name}
                          </div>
                          <div className="text-[12.5px] text-ink-soft">
                            {km(plan.equipment.distanceKm)} away · {rupees(plan.equipment.listing.ratePerHour)}/hour ·{' '}
                            {plan.equipment.owner.name}
                          </div>
                        </div>
                      </div>
                      <div className="mt-4 flex items-center justify-between rounded-lg bg-canvas px-4 py-3">
                        <span className="text-[13px] text-ink-soft">Match score</span>
                        <span className="tnum text-[17px] font-semibold">
                          {plan.equipment.match.score}
                        </span>
                      </div>
                      <Link to={`/app/equipment/${plan.equipment.listing.id}`} className="mt-4 block">
                        <Button variant="secondary" className="w-full">
                          View and book
                          <ArrowRight size={15} />
                        </Button>
                      </Link>
                    </>
                  ) : (
                    <p className="text-[13.5px] text-ink-soft">
                      No machine of that category is listed nearby for this date.
                    </p>
                  )}
                </div>
              </Card>
            </div>

            <Card>
              <CardHeader
                title="What the alternatives would have paid"
                subtitle="The same lot, run to every other mandi trading it today"
              />
              <div className="overflow-x-auto px-5 pb-5">
                <table className="w-full min-w-[520px] text-[13px]">
                  <thead>
                    <tr className="border-b border-line text-left text-[11px] tracking-wide text-ink-faint uppercase">
                      <th className="pb-2 font-medium">Mandi</th>
                      <th className="pb-2 text-right font-medium">₹/kg</th>
                      <th className="pb-2 text-right font-medium">Distance</th>
                      <th className="pb-2 text-right font-medium">Spoilage</th>
                      <th className="pb-2 text-right font-medium">Net</th>
                      <th className="pb-2 text-right font-medium">vs best</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {[plan.recommendation, ...plan.alternatives].map((c) => (
                      <tr key={c.mandi.id} className={c.recommended ? 'bg-leaf-soft/60' : undefined}>
                        <td className="py-2.5 font-medium">{c.mandi.label}</td>
                        <td className="tnum py-2.5 text-right">{c.price.pricePerKg.toFixed(2)}</td>
                        <td className="tnum py-2.5 text-right text-ink-soft">{km(c.route.distanceKm)}</td>
                        <td className="tnum py-2.5 text-right text-ink-soft">
                          {percent(c.spoilage.spoilage)}
                        </td>
                        <td className="tnum py-2.5 text-right font-semibold">{rupees(c.netRealization)}</td>
                        <td className="tnum py-2.5 text-right text-ink-faint">
                          {c.recommended
                            ? '—'
                            : `− ${rupees(plan.netRealization - c.netRealization)}`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            <div className="flex flex-wrap gap-3">
              <Link to="/app/transport">
                <Button>
                  Change the assumptions
                  <ArrowRight size={16} />
                </Button>
              </Link>
              <Link to="/app/equipment">
                <Button variant="secondary">Find equipment</Button>
              </Link>
            </div>
          </>
        )}
      </div>
    </>
  )
}
