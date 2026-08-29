import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, MapPin, Sparkles } from 'lucide-react'
import { PageHeader } from '@/layouts/AppShell'
import { Badge, Button, Card, CardHeader, Provenance, RiskBadge, Skeleton, Stat } from '@/components/ui'
import { useLiveAsync } from '@/hooks/useAsync'
import { farmService } from '@/services/farm'
import { intelligenceService } from '@/services/intelligence'
import { YOU, YOUR_FIELD } from '@/data/seed'
import { cropById } from '@/data/crops'
import { PRICE_SOURCE } from '@/data/prices'
import { day, km, rupees, weight } from '@/lib/utils'
import { useSession } from '@/store/session'

export function Dashboard() {
  const navigate = useNavigate()
  const setActiveLot = useSession((s) => s.setActiveLot)

  const { data: lots } = useLiveAsync(() => farmService.myLots(), [])
  const nextLot = lots?.find((l) => l.status !== 'sold') ?? null
  const { data: plan, loading: planning } = useLiveAsync(
    () => (nextLot ? intelligenceService.planFor(nextLot) : Promise.resolve(null)),
    [nextLot?.id, nextLot?.weightKg],
  )

  const crop = nextLot ? cropById(nextLot.cropId) : null
  const health = YOUR_FIELD.health

  return (
    <>
      <PageHeader
        title={`Good morning, ${YOU.name.split(' ')[0]}`}
        subtitle={`${YOUR_FIELD.name} · ${YOUR_FIELD.areaAcres} acres`}
        action={
          <Badge tone="neutral">
            <MapPin size={12} />
            {YOU.place.name}, {YOU.place.district}
          </Badge>
        }
      />

      <div className="space-y-5 px-5 sm:px-8">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Stat
            label="Crop health"
            value={`${health.score}%`}
            tone={health.score > 80 ? 'good' : 'warn'}
            hint={`${crop?.label ?? 'Crop'} · pest risk ${health.pestRisk}`}
          />
          <Stat
            label="Next harvest"
            value={nextLot ? weight(nextLot.weightKg) : '—'}
            hint={nextLot ? `${crop?.label} · ${day(nextLot.harvestOn)}` : 'No lot planned'}
          />
          <Stat
            label="Recommended mandi"
            value={planning ? <Skeleton className="h-6 w-24" /> : (plan?.recommendation.mandi.label ?? '—')}
            hint={
              plan
                ? `${rupees(plan.recommendation.price.pricePerKg, { decimals: true })}/kg · ${km(plan.recommendation.route.distanceKm)}`
                : undefined
            }
          />
          <Stat
            label="Net realization"
            value={planning ? <Skeleton className="h-6 w-28" /> : plan ? rupees(plan.netRealization) : '—'}
            tone="good"
            hint={plan ? `After transport and ${(plan.recommendation.spoilage.spoilage * 100).toFixed(1)}% loss` : undefined}
          />
        </div>

        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-start justify-between gap-4 px-5 pt-5">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-forest">
                <Sparkles size={16} className="text-white" />
              </span>
              <div>
                <h2 className="text-[15px] font-semibold tracking-tight">FarmApp Intelligence</h2>
                <Provenance className="mt-0.5">AI-assisted recommendation, fully explained</Provenance>
              </div>
            </div>
            {plan ? (
              <Badge tone="forest">Rank 1 of {plan.alternatives.length + 1} mandis evaluated</Badge>
            ) : null}
          </div>

          {planning ? (
            <div className="space-y-3 px-5 py-5">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          ) : plan && nextLot ? (
            <>
              <p className="px-5 pt-4 text-[15px] leading-relaxed text-ink">
                Your {weight(nextLot.weightKg)} of {plan.crop.label.toLowerCase()} is ready{' '}
                {day(nextLot.harvestOn).toLowerCase()}. Of the {plan.alternatives.length + 1} mandis
                trading {plan.crop.label.toLowerCase()} today,{' '}
                <strong className="font-semibold">{plan.recommendation.mandi.label}</strong> leaves you
                the most after the trip and the spoilage —{' '}
                <strong className="font-semibold">{rupees(plan.netRealization)}</strong>
                {plan.recommendation.aggregation.partners.length > 0 ? (
                  <>
                    , with {plan.recommendation.aggregation.partners.length} neighbour
                    {plan.recommendation.aggregation.partners.length > 1 ? 's' : ''} sharing the
                    vehicle and saving you {rupees(plan.savingVsSolo)}
                  </>
                ) : null}
                .
              </p>

              <div className="mt-4 grid gap-px border-t border-line bg-line sm:grid-cols-4">
                <MiniFact label="Gross" value={rupees(plan.grossRevenue)} />
                <MiniFact label="Transport" value={`− ${rupees(plan.recommendation.transportCost)}`} />
                <MiniFact
                  label="Expected loss"
                  value={`− ${rupees(plan.recommendation.lossValue)}`}
                  hint={`${(plan.recommendation.spoilage.spoilage * 100).toFixed(1)}% of the lot`}
                />
                <MiniFact label="You keep" value={rupees(plan.netRealization)} strong />
              </div>

              <div className="flex flex-wrap items-center gap-3 px-5 py-4">
                <Button
                  onClick={() => {
                    setActiveLot(nextLot.id)
                    navigate('/app/plan')
                  }}
                >
                  See the full plan
                  <ArrowRight size={16} />
                </Button>
                <Link to="/app/transport">
                  <Button variant="secondary">Change the assumptions</Button>
                </Link>
              </div>
            </>
          ) : (
            <p className="px-5 py-6 text-[14px] text-ink-soft">
              No mandi in the snapshot is trading this crop today, so there is nothing to compare.
            </p>
          )}
        </Card>

        <div className="grid gap-5 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader
              title="Today's mandi prices"
              subtitle={`${plan?.crop.label ?? 'Your crop'} across the district`}
              action={<Badge tone="neutral">Agmarknet {PRICE_SOURCE.arrivalDate}</Badge>}
            />
            <div className="overflow-x-auto px-5 pb-5">
              <table className="w-full min-w-[520px] text-[13.5px]">
                <thead>
                  <tr className="border-b border-line text-left text-[11.5px] tracking-wide text-ink-faint uppercase">
                    <th className="pb-2 font-medium">Mandi</th>
                    <th className="pb-2 text-right font-medium">₹/kg</th>
                    <th className="pb-2 text-right font-medium">Distance</th>
                    <th className="pb-2 text-right font-medium">Net to you</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {plan
                    ? [plan.recommendation, ...plan.alternatives].map((c) => (
                        <tr key={c.mandi.id} className={c.recommended ? 'bg-leaf-soft/60' : undefined}>
                          <td className="py-2.5 font-medium">
                            {c.mandi.label}
                            {c.recommended ? (
                              <Badge tone="good" className="ml-2">
                                Recommended
                              </Badge>
                            ) : null}
                          </td>
                          <td className="tnum py-2.5 text-right">
                            {c.price.pricePerKg.toFixed(2)}
                          </td>
                          <td className="tnum py-2.5 text-right text-ink-soft">
                            {km(c.route.distanceKm)}
                          </td>
                          <td className="tnum py-2.5 text-right font-semibold">
                            {rupees(c.netRealization)}
                          </td>
                        </tr>
                      ))
                    : null}
                </tbody>
              </table>
            </div>
          </Card>

          <Card>
            <CardHeader title="Field health" subtitle={YOUR_FIELD.name} />
            <div className="space-y-2.5 px-5 pb-5">
              {[
                ['Disease', health.diseaseRisk],
                ['Pest', health.pestRisk],
                ['Water stress', health.waterStress],
                ['Nutrient', health.nutrientRisk],
              ].map(([label, level]) => (
                <div key={label} className="flex items-center justify-between">
                  <span className="text-[13.5px] text-ink-soft">{label}</span>
                  <RiskBadge level={level as 'low' | 'medium' | 'high'} />
                </div>
              ))}
              <Provenance className="pt-2">
                Prototype assessment from sowing date, crop stage and the seasonal weather profile.
                Not a diagnosis, and not a substitute for walking the field.
              </Provenance>
            </div>
          </Card>
        </div>
      </div>
    </>
  )
}

function MiniFact({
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
