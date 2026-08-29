import { useMemo } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { PageHeader } from '@/layouts/AppShell'
import { Badge, Card, CardHeader, Provenance, Stat } from '@/components/ui'
import { MapPanel, type MapMarker } from '@/components/MapPanel'
import { useLiveAsync } from '@/hooks/useAsync'
import { intelligenceService } from '@/services/intelligence'
import { LISTINGS, TRANSPORT_POOL, VEHICLES } from '@/data/seed'
import { MANDIS } from '@/data/geography'
import { PRICE_SOURCE, priceAt } from '@/data/prices'
import { cropById } from '@/data/crops'
import { rupees, weight } from '@/lib/utils'

export function AdminDashboard() {
  const { data: stats } = useLiveAsync(() => intelligenceService.platformStats(), [])

  const markers: MapMarker[] = useMemo(
    () => [
      ...TRANSPORT_POOL.slice(0, 90).map((r) => ({
        lat: r.pickup.lat,
        lng: r.pickup.lng,
        kind: 'partner' as const,
      })),
      ...LISTINGS.map((l) => ({
        lat: l.place.lat,
        lng: l.place.lng,
        kind: 'equipment' as const,
      })),
      ...MANDIS.filter((m) => m.district === 'Nashik').map((m) => ({
        lat: m.place.lat,
        lng: m.place.lng,
        kind: 'mandi' as const,
        label: m.label,
      })),
    ],
    [],
  )

  const cropMix = useMemo(() => {
    const counts = new Map<string, number>()
    for (const r of TRANSPORT_POOL) {
      const label = cropById(r.cropId).label
      counts.set(label, (counts.get(label) ?? 0) + r.weightKg)
    }
    return [...counts.entries()]
      .map(([crop, kg]) => ({ crop, tonnes: Math.round((kg / 1000) * 10) / 10 }))
      .sort((a, b) => b.tonnes - a.tonnes)
      .slice(0, 7)
  }, [])

  const onionPrices = useMemo(
    () =>
      MANDIS.map((m) => ({ mandi: m.label, price: priceAt(m.id, 'Onion')?.pricePerKg ?? null }))
        .filter((x): x is { mandi: string; price: number } => x.price !== null)
        .sort((a, b) => b.price - a.price),
    [],
  )

  return (
    <>
      <PageHeader
        title="Platform"
        subtitle="Activity across Nashik district and its neighbours."
        action={<Badge tone="neutral">Agmarknet {PRICE_SOURCE.arrivalDate}</Badge>}
      />

      <div className="space-y-5 px-5 pb-8 sm:px-8">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Stat label="Farmers" value={String(stats?.farmers ?? '—')} />
          <Stat label="Equipment listed" value={String(stats?.listings ?? '—')} hint={`${stats?.owners ?? 0} owners`} />
          <Stat label="Vehicles" value={String(VEHICLES.length)} hint={`${stats?.transporters ?? 0} transporters`} />
          <Stat
            label="Open transport requests"
            value={String(stats?.openRequests ?? '—')}
            hint={weight(TRANSPORT_POOL.reduce((s, r) => s + r.weightKg, 0))}
            tone="good"
          />
        </div>

        <Card className="overflow-hidden">
          <CardHeader
            title="Where the activity is"
            subtitle="Open pickups, listed machinery and the mandis they serve"
          />
          <div className="px-5 pb-5">
            <MapPanel className="h-[380px]" markers={markers} fit="district" />
            <div className="mt-3 flex flex-wrap gap-4 text-[12px] text-ink-soft">
              <Legend color="#2f8a4e" label="Open transport request" />
              <Legend color="#8a6a3c" label="Equipment listing" />
              <Legend color="#b7791f" label="Mandi" />
            </div>
          </div>
        </Card>

        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader title="Onion price by mandi" subtitle="Published today, ₹ per kg" />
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
                    contentStyle={{
                      borderRadius: 10,
                      border: '1px solid #e4e6df',
                      fontSize: 12,
                    }}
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
                Real published prices. The spread between the highest and lowest mandi is what the
                recommendation engine trades off against distance and spoilage.
              </Provenance>
            </div>
          </Card>

          <Card>
            <CardHeader title="What is moving" subtitle="Open requests by crop, tonnes" />
            <div className="px-2 pb-4">
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={cropMix} margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
                  <CartesianGrid strokeDasharray="2 4" stroke="#e4e6df" vertical={false} />
                  <XAxis
                    dataKey="crop"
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
                    formatter={(v: number) => [`${v} t`, 'Open volume']}
                  />
                  <Bar dataKey="tonnes" fill="#8a6a3c" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="border-t border-line px-5 py-3">
              <Provenance>Generated demo population, aggregated live.</Provenance>
            </div>
          </Card>
        </div>
      </div>
    </>
  )
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />
      {label}
    </span>
  )
}
