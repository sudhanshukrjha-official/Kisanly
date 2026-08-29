import { BellRing, Boxes } from 'lucide-react'
import { PageHeader } from '@/layouts/AppShell'
import { Badge, Card, CardHeader, Provenance, Stat } from '@/components/ui'
import { useLiveAsync } from '@/hooks/useAsync'
import { equipmentService } from '@/services/equipment'
import { LISTINGS, OWNERS } from '@/data/seed'
import { rupees, shortDay } from '@/lib/utils'
import { availabilityOn } from '@/engine/equipment'

/**
 * An FPO or CHC is an Equipment Owner with several listings, not a separate
 * role - see docs/adr/0004. This one holds three machines, so it is exactly the
 * view a small centre would use.
 */
export function OwnerDashboard() {
  const owner = OWNERS[0]
  const { data: listings } = useLiveAsync(
    () => equipmentService.listingsOwnedBy(owner.id),
    [owner.id],
  )
  const { data: alerts } = useLiveAsync(() => equipmentService.demandAlerts(), [])
  const { data: bookings } = useLiveAsync(() => equipmentService.bookings(), [])

  const mine = listings ?? []
  const today = LISTINGS[0]?.calendar[0]?.date ?? '2026-08-29'

  const bookedDays = mine.reduce(
    (sum, l) => sum + l.calendar.filter((d) => d.state === 'booked').length,
    0,
  )
  const totalDays = mine.reduce((sum, l) => sum + l.calendar.length, 0)
  const utilisation = totalDays ? bookedDays / totalDays : 0
  const monthlyEarnings = mine.reduce((sum, l) => sum + l.ratePerHour * 6 * bookedDays, 0)

  const relevantAlerts = (alerts ?? []).filter((a) => mine.some((l) => l.category === a.category))

  return (
    <>
      <PageHeader
        title="My Equipment"
        subtitle={`${owner.name} · ${owner.place.name}, ${owner.place.district}`}
      />

      <div className="space-y-5 px-5 pb-8 sm:px-8">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Stat label="Machines listed" value={String(mine.length)} />
          <Stat
            label="Utilisation"
            value={`${Math.round(utilisation * 100)}%`}
            hint={`${bookedDays} booked days of ${totalDays}`}
            tone={utilisation > 0.25 ? 'good' : 'warn'}
          />
          <Stat label="Indicative monthly earnings" value={rupees(monthlyEarnings)} />
          <Stat
            label="Bookings from FarmApp"
            value={String(bookings?.length ?? 0)}
            hint="Made in this session"
          />
        </div>

        {relevantAlerts.length ? (
          <Card className="border-earth/25 bg-earth-soft/60">
            <CardHeader
              title="Demand near you"
              subtitle="Clusters of open requests for machines you own"
              action={
                <Badge tone="warn">
                  <BellRing size={12} />
                  {relevantAlerts.length} cluster{relevantAlerts.length > 1 ? 's' : ''}
                </Badge>
              }
            />
            <ul className="divide-y divide-line px-5 pb-5">
              {relevantAlerts.map((a) => (
                <li key={`${a.category}-${a.fromDate}`} className="py-3">
                  <div className="text-[14px] font-medium capitalize">
                    {a.requests.length} farmers need a {a.category}
                  </div>
                  <div className="text-[12.5px] text-ink-soft">
                    Within {a.radiusKm} km of {a.centre.name}, between {shortDay(a.fromDate)} and{' '}
                    {shortDay(a.toDate)} · total{' '}
                    {a.requests.reduce((s, r) => s + r.hours, 0)} hours of work
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        ) : null}

        <Card>
          <CardHeader title="Listings" subtitle="Availability, rate and condition" />
          <ul className="divide-y divide-line">
            {mine.map((l) => {
              const state = availabilityOn(l, today)
              return (
                <li key={l.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-earth-soft">
                    <Boxes size={16} className="text-earth" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-[14px] font-medium">
                      {l.brand} {l.name}
                    </div>
                    <div className="text-[12.5px] text-ink-soft capitalize">
                      {l.category} · {l.condition} · rated {l.rating.toFixed(1)} across{' '}
                      {l.totalBookings} bookings
                    </div>
                  </div>
                  <div className="tnum text-[14px] font-semibold">{rupees(l.ratePerHour)}/h</div>
                  <Badge tone={state === 'available' ? 'good' : state === 'booked' ? 'bad' : 'warn'}>
                    {state}
                  </Badge>
                </li>
              )
            })}
          </ul>
          <div className="border-t border-line px-5 py-3">
            <Provenance>
              Listings and their booking histories are generated demo data. Utilisation and the
              demand clusters are computed from it.
            </Provenance>
          </div>
        </Card>
      </div>
    </>
  )
}
