import { useEffect, useMemo, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { priceDedicated } from '@/engine/pricing'
import { PageHeader } from '@/layouts/AppShell'
import { Badge, Button, Card, CardHeader, Empty, Provenance, Stat } from '@/components/ui'
import { MapPanel, type MapMarker } from '@/components/MapPanel'
import { getWorld, resetWorld, subscribe } from '@/services/db'
import { MANDIS } from '@/data/geography'
import { PRICE_SOURCE, priceAt } from '@/data/prices'
import { cropById } from '@/data/crops'
import { remainingKg } from '@/engine/trip'
import { rupees, weight } from '@/lib/utils'

/** Re-reads the shared world whenever anything writes to it, including another tab. */
function useWorld() {
  const [, setTick] = useState(0)
  useEffect(() => subscribe(() => setTick((t) => t + 1)), [])
  return getWorld()
}

export function Platform() {
  const world = useWorld()

  const markers: MapMarker[] = useMemo(
    () => [
      ...world.lots.map((l) => ({ lat: l.pickup.lat, lng: l.pickup.lng, kind: 'partner' as const })),
      ...world.listings.map((l) => ({
        lat: l.place.lat,
        lng: l.place.lng,
        kind: 'equipment' as const,
      })),
      ...MANDIS.filter((m) => world.trips.some((t) => t.mandiId === m.id)).map((m) => ({
        lat: m.place.lat,
        lng: m.place.lng,
        kind: 'mandi' as const,
        label: m.label,
      })),
    ],
    [world],
  )

  const cropMix = useMemo(() => {
    const counts = new Map<string, number>()
    for (const lot of world.lots) {
      const label = cropById(lot.cropId).label
      counts.set(label, (counts.get(label) ?? 0) + lot.weightKg)
    }
    return [...counts.entries()]
      .map(([crop, kg]) => ({ crop, kg }))
      .sort((a, b) => b.kg - a.kg)
      .slice(0, 8)
  }, [world])

  const onionPrices = useMemo(
    () =>
      MANDIS.map((m) => ({ mandi: m.label, price: priceAt(m.id, 'Onion')?.pricePerKg ?? null }))
        .filter((x): x is { mandi: string; price: number } => x.price !== null)
        .sort((a, b) => b.price - a.price),
    [],
  )

  const sharedTrips = world.trips.filter((t) => t.members.length > 1)
  /**
   * What pooling was worth, measured against the only honest counterfactual:
   * what each of those farmers would have paid for a vehicle of their own.
   * Never negative in aggregate here, because a farmer shown both prices who
   * still chose pool had a reason - but individual members can be above their
   * dedicated price and that is theirs to have chosen (docs/adr/0007).
   */
  const totalSaved = sharedTrips.reduce(
    (sum, t) =>
      sum +
      t.members.reduce(
        (s, m) => s + (priceDedicated(m.weightKg, m.distanceKm).price - m.price),
        0,
      ),
    0,
  )

  const empty = world.accounts.length === 0

  return (
    <>
      <PageHeader
        title="Platform"
        subtitle="Everything registered on this device."
        action={<Badge tone="neutral">Agmarknet {PRICE_SOURCE.arrivalDate}</Badge>}
      />

      <div className="space-y-5 px-5 pb-8 sm:px-8">
        {empty ? (
          <Card>
            <Empty
              title="Nobody has registered yet"
              detail="This view fills as accounts are created and lots added. The mandi prices below are real regardless — they come from the government feed, not from anything anyone typed in."
            />
          </Card>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <Stat
                label="Accounts"
                value={String(world.accounts.length)}
                hint={`${world.accounts.filter((a) => a.role === 'farmer').length} farmers · ${world.accounts.filter((a) => a.role === 'transporter').length} transporters`}
              />
              <Stat
                label="Lots"
                value={String(world.lots.length)}
                hint={weight(world.lots.reduce((s, l) => s + l.weightKg, 0))}
              />
              <Stat
                label="Trips"
                value={String(world.trips.length)}
                hint={`${sharedTrips.length} shared between farmers`}
              />
              <Stat label="Saved by sharing" value={rupees(totalSaved)} tone="good" />
            </div>

            <Card className="overflow-hidden">
              <CardHeader
                title="Where the activity is"
                subtitle="Lot pickups, listed machinery and the mandis being used"
              />
              <div className="px-5 pb-5">
                <MapPanel className="h-[360px]" markers={markers} fit="district" />
              </div>
            </Card>

            {world.trips.length ? (
              <Card>
                <CardHeader title="Trips" subtitle="Capacity used and spare" />
                <ul className="divide-y divide-line">
                  {world.trips.map((t) => (
                    <li key={t.id} className="flex flex-wrap items-center gap-4 px-5 py-3.5">
                      <div className="min-w-0 flex-1">
                        <div className="text-[14px] font-medium">
                          {MANDIS.find((m) => m.id === t.mandiId)?.label} · {t.members.length} lot
                          {t.members.length > 1 ? 's' : ''}
                        </div>
                        <div className="text-[12.5px] text-ink-soft">
                          {weight(t.capacityKg - remainingKg(t))} of {weight(t.capacityKg)} used ·{' '}
                          {rupees(t.members.reduce((s, m) => s + m.price, 0))} committed
                        </div>
                      </div>
                      <Badge tone={t.status === 'delivered' ? 'good' : 'neutral'}>{t.status}</Badge>
                    </li>
                  ))}
                </ul>
              </Card>
            ) : null}

            {cropMix.length ? (
              <Card>
                <CardHeader title="What is being grown" subtitle="Across every lot added" />
                <div className="px-2 pb-4">
                  <ResponsiveContainer width="100%" height={240}>
                    <BarChart data={cropMix} margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
                      <CartesianGrid strokeDasharray="2 4" stroke="#e4e6df" vertical={false} />
                      <XAxis dataKey="crop" tick={{ fontSize: 11, fill: '#8b9a92' }} stroke="#e4e6df" />
                      <YAxis tick={{ fontSize: 11, fill: '#8b9a92' }} stroke="#e4e6df" width={44} />
                      <Tooltip
                        cursor={{ fill: 'rgba(0,0,0,.035)' }}
                        contentStyle={{ borderRadius: 10, border: '1px solid #e4e6df', fontSize: 12 }}
                        formatter={(v: number) => [`${v} kg`, 'Added']}
                      />
                      <Bar dataKey="kg" fill="#8a6a3c" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            ) : null}
          </>
        )}

        <Card>
          <CardHeader
            title="Onion price by mandi"
            subtitle="Published today, ₹ per kg — real regardless of what anyone has added"
          />
          <div className="px-2 pb-4">
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={onionPrices} margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
                <CartesianGrid strokeDasharray="2 4" stroke="#e4e6df" vertical={false} />
                <XAxis
                  dataKey="mandi"
                  tick={{ fontSize: 10, fill: '#8b9a92' }}
                  interval={0}
                  angle={-25}
                  textAnchor="end"
                  height={62}
                  stroke="#e4e6df"
                />
                <YAxis tick={{ fontSize: 11, fill: '#8b9a92' }} stroke="#e4e6df" width={38} />
                <Tooltip
                  cursor={{ fill: 'rgba(0,0,0,.035)' }}
                  contentStyle={{ borderRadius: 10, border: '1px solid #e4e6df', fontSize: 12 }}
                  formatter={(v: number) => [rupees(v, { decimals: true }), 'Modal price']}
                />
                <Bar dataKey="price" radius={[4, 4, 0, 0]}>
                  {onionPrices.map((entry, i) => (
                    <Cell key={entry.mandi} fill={i === 0 ? '#14532d' : '#2f8a4e'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="border-t border-line px-5 py-3">
            <Provenance>
              {PRICE_SOURCE.label}, arrival date {PRICE_SOURCE.arrivalDate}.
            </Provenance>
          </div>
        </Card>

        <Card>
          <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
            <div>
              <div className="text-[14px] font-medium">Clear everything on this device</div>
              <Provenance className="mt-0.5">
                Deletes every account, lot, trip and listing. Mandi prices are unaffected.
              </Provenance>
            </div>
            <Button
              variant="danger"
              onClick={() => {
                resetWorld()
                window.location.href = '/'
              }}
            >
              Reset
            </Button>
          </div>
        </Card>
      </div>
    </>
  )
}
