import { useState } from 'react'
import { Link } from 'react-router-dom'
import { BellRing, MapPin, Star, Users } from 'lucide-react'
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
import { useLiveAsync } from '@/hooks/useAsync'
import { equipmentService } from '@/services/equipment'
import { YOU } from '@/data/seed'
import { km, rupees, shortDay } from '@/lib/utils'
import type { EquipmentCategory, ScoredListing } from '@/types/domain'

const CATEGORIES: { value: EquipmentCategory | 'all'; label: string }[] = [
  { value: 'all', label: 'All machinery' },
  { value: 'tractor', label: 'Tractor' },
  { value: 'rotavator', label: 'Rotavator' },
  { value: 'seeder', label: 'Seeder' },
  { value: 'sprayer', label: 'Sprayer' },
  { value: 'harvester', label: 'Harvester' },
  { value: 'thresher', label: 'Thresher' },
  { value: 'cultivator', label: 'Cultivator' },
  { value: 'plough', label: 'Plough' },
]

export function EquipmentMarketplace() {
  const [category, setCategory] = useState<EquipmentCategory | 'all'>('rotavator')
  const [date, setDate] = useState('2026-08-31')
  const [hours, setHours] = useState(3)

  const { data: results, loading } = useLiveAsync(
    () =>
      equipmentService.search({
        category,
        place: YOU.place,
        date,
        hours,
        needsOperator: true,
      }),
    [category, date, hours],
  )

  const { data: alerts } = useLiveAsync(() => equipmentService.demandAlerts(), [])
  const topAlert = alerts?.[0] ?? null

  const best = results?.[0] ?? null
  const rest = results?.slice(1, 9) ?? []

  return (
    <>
      <PageHeader
        title="Equipment Sharing"
        subtitle="Hyperlocal machinery, matched on distance, availability, price, rating and condition — not listed at random."
      />

      <div className="space-y-5 px-5 pb-8 sm:px-8">
        <Card>
          <div className="grid gap-4 px-5 py-5 sm:grid-cols-3">
            <Field label="What do you need?">
              <Select
                value={category}
                onChange={(e) => setCategory(e.target.value as EquipmentCategory | 'all')}
              >
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Date">
              <TextInput type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </Field>
            <Field label="Hours">
              <TextInput
                type="number"
                min={1}
                max={10}
                value={hours}
                onChange={(e) => setHours(Math.max(1, Number(e.target.value)))}
              />
            </Field>
          </div>
        </Card>

        {topAlert ? (
          <Card className="overflow-hidden border-earth/25 bg-earth-soft/60">
            <div className="flex flex-wrap items-center gap-4 px-5 py-4">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white">
                <BellRing size={17} className="text-earth" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-[14px] font-semibold text-ink">
                  {topAlert.requests.length} farmers within {topAlert.radiusKm} km need a{' '}
                  {topAlert.category} between {shortDay(topAlert.fromDate)} and{' '}
                  {shortDay(topAlert.toDate)}
                </div>
                <div className="text-[12.5px] text-ink-soft">
                  Clustered from open requests around {topAlert.centre.name}. Owners nearby can
                  respond, and the same cluster is what a group booking forms from.
                </div>
              </div>
            </div>
          </Card>
        ) : null}

        {loading ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <Card key={i} className="space-y-3 p-5">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-1/2" />
              </Card>
            ))}
          </div>
        ) : best ? (
          <>
            <Card className="overflow-hidden">
              <CardHeader
                title="Best match"
                subtitle="Scored on six weighted factors, all shown"
                action={
                  <Badge tone="forest">
                    <Star size={11} />
                    {best.match.score}
                  </Badge>
                }
              />
              <div className="grid gap-5 px-5 pb-5 lg:grid-cols-2">
                <div>
                  <div className="text-[17px] font-semibold tracking-tight">
                    {best.listing.brand} {best.listing.name}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-ink-soft">
                    <span className="inline-flex items-center gap-1">
                      <MapPin size={12} />
                      {km(best.distanceKm)}
                    </span>
                    <span>{rupees(best.listing.ratePerHour)}/hour</span>
                    <span className="inline-flex items-center gap-1">
                      <Star size={12} className="text-warn" />
                      {best.listing.rating.toFixed(1)}
                    </span>
                    <span>{best.listing.condition}</span>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {best.owner.verified ? <Badge tone="good">Verified owner</Badge> : null}
                    <Badge tone="neutral">Trust {best.owner.trustScore}</Badge>
                    {best.listing.operatorAvailable ? (
                      <Badge tone="neutral">Operator available</Badge>
                    ) : null}
                    {best.listing.transportAvailable ? (
                      <Badge tone="neutral">Delivers to field</Badge>
                    ) : null}
                  </div>
                  <div className="mt-4 flex items-baseline gap-2">
                    <span className="tnum text-[24px] font-semibold">
                      {rupees(best.estimatedTotal)}
                    </span>
                    <span className="text-[13px] text-ink-soft">
                      for {hours} hours with an operator
                    </span>
                  </div>
                  <Link to={`/app/equipment/${best.listing.id}`} className="mt-4 inline-block">
                    <Button>View and book</Button>
                  </Link>
                </div>

                <div className="rounded-xl bg-canvas px-4 py-3.5">
                  <div className="text-[12px] font-medium tracking-wide text-ink-faint uppercase">
                    Why this one
                  </div>
                  <div className="mt-1">
                    {best.match.factors.map((f) => (
                      <div key={f.label} className="py-1.5">
                        <div className="flex items-baseline justify-between gap-3">
                          <span className="text-[13px] font-medium">{f.label}</span>
                          <span className="tnum text-[11.5px] text-ink-faint">
                            weight {Math.round(f.weight * 100)}%
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-black/[0.07]">
                          <div
                            className="h-full rounded-full bg-leaf transition-[width] duration-500"
                            style={{ width: `${Math.round(f.score * 100)}%` }}
                          />
                        </div>
                        <p className="mt-1 text-[11.5px] text-ink-soft">{f.detail}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </Card>

            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {rest.map((r) => (
                <ListingCard key={r.listing.id} result={r} hours={hours} />
              ))}
            </div>

            <Provenance>
              Equipment listings, owners and ratings are generated demo data. The matching, the
              scores and the availability checks are real computations over that data.
            </Provenance>
          </>
        ) : (
          <Card>
            <Empty
              title="Nothing listed for that"
              detail="No owner nearby has that category listed. In the real product this is where you would post an Equipment Request and let the demand alert find you an owner."
            />
          </Card>
        )}
      </div>
    </>
  )
}

function ListingCard({ result, hours }: { result: ScoredListing; hours: number }) {
  const { listing, owner, distanceKm, match, estimatedTotal } = result
  return (
    <Link to={`/app/equipment/${listing.id}`} className="block">
      <Card className="h-full px-5 py-4 transition-colors hover:border-ink-faint">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="truncate text-[14.5px] font-semibold">
              {listing.brand} {listing.name}
            </div>
            <div className="mt-0.5 text-[12.5px] text-ink-soft">
              {km(distanceKm)} · {owner.name}
            </div>
          </div>
          <Badge tone={match.score >= 80 ? 'good' : 'neutral'}>{match.score}</Badge>
        </div>
        <div className="mt-3 flex items-center justify-between">
          <span className="tnum text-[15px] font-semibold">{rupees(estimatedTotal)}</span>
          <span className="text-[12px] text-ink-faint">{hours} h estimate</span>
        </div>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          <Badge tone="neutral">
            <Star size={10} className="text-warn" />
            {listing.rating.toFixed(1)}
          </Badge>
          <Badge tone="neutral">{listing.condition}</Badge>
          {listing.operatorAvailable ? (
            <Badge tone="neutral">
              <Users size={10} />
              Operator
            </Badge>
          ) : null}
        </div>
      </Card>
    </Link>
  )
}
