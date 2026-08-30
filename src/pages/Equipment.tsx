import { useState } from 'react'
import { BellRing, MapPin, Plus, Trash2 } from 'lucide-react'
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
  Select,
  Skeleton,
  TextInput,
} from '@/components/ui'
import { useLiveAsync } from '@/hooks/useAsync'
import { useAccount } from '@/hooks/useAccount'
import { equipmentService } from '@/services/equipment'
import { toast } from '@/components/Toaster'
import { km, rupees, shortDay } from '@/lib/utils'
import type { EquipmentCategory, ScoredListing } from '@/types/domain'

const CATEGORIES: { value: EquipmentCategory; label: string }[] = [
  { value: 'tractor', label: 'Tractor' },
  { value: 'rotavator', label: 'Rotavator' },
  { value: 'seeder', label: 'Seeder' },
  { value: 'sprayer', label: 'Sprayer' },
  { value: 'harvester', label: 'Harvester' },
  { value: 'thresher', label: 'Thresher' },
  { value: 'cultivator', label: 'Cultivator' },
  { value: 'plough', label: 'Plough' },
]

const today = () => new Date().toISOString().slice(0, 10)

// ---------------------------------------------------------------- farmer

export function EquipmentSearch() {
  const { account } = useAccount()
  const [category, setCategory] = useState<EquipmentCategory | 'all'>('all')
  const [date, setDate] = useState(today())
  const [hours, setHours] = useState(3)
  const [posting, setPosting] = useState(false)

  const { data: results, loading } = useLiveAsync(
    () =>
      account
        ? equipmentService.search({
            category,
            place: account.place,
            date,
            hours,
            needsOperator: true,
          })
        : Promise.resolve([]),
    [account?.id, category, date, hours],
  )

  async function postRequest() {
    if (!account || category === 'all') {
      toast('Choose which machine you need first', 'bad')
      return
    }
    setPosting(true)
    try {
      await equipmentService.postRequest({
        farmerId: account.id,
        farmerName: account.name,
        category,
        place: account.place,
        date,
        hours,
      })
      toast('Posted — owners nearby will see the demand')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not post that', 'bad')
    } finally {
      setPosting(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Equipment"
        subtitle="Machinery listed by owners near you, ranked on distance, availability, price and their record."
      />

      <div className="space-y-5 px-5 pb-8 sm:px-8">
        <Card>
          <div className="grid gap-4 px-5 py-5 sm:grid-cols-3">
            <Field label="What do you need?">
              <Select
                value={category}
                onChange={(e) => setCategory(e.target.value as EquipmentCategory | 'all')}
              >
                <option value="all">Anything</option>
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

        {loading ? (
          <Card className="space-y-3 p-6">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-3 w-full" />
          </Card>
        ) : results?.length ? (
          <div className="grid gap-4 md:grid-cols-2">
            {results.map((r) => (
              <ListingCard key={r.listing.id} result={r} date={date} hours={hours} farmerId={account!.id} />
            ))}
          </div>
        ) : (
          <Card>
            <Empty
              title="Nothing listed for that yet"
              detail="No owner has listed that machine. Post what you need — when a few farmers nearby want the same thing, owners see it as a demand cluster."
              action={
                <Button onClick={postRequest} disabled={posting}>
                  {posting ? 'Posting…' : 'Post what I need'}
                </Button>
              }
            />
          </Card>
        )}
      </div>
    </>
  )
}

function ListingCard({
  result,
  date,
  hours,
  farmerId,
}: {
  result: ScoredListing
  date: string
  hours: number
  farmerId: string
}) {
  const [booking, setBooking] = useState(false)
  const { listing, owner, distanceKm, match, estimatedTotal } = result

  async function book() {
    setBooking(true)
    try {
      await equipmentService.book({
        listingId: listing.id,
        farmerId,
        date,
        startHour: 7,
        endHour: 7 + hours,
        withOperator: listing.operatorAvailable,
        withTransport: false,
      })
      toast(`Booked ${listing.brand} ${listing.name} for ${shortDay(date)}`)
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not book that', 'bad')
    } finally {
      setBooking(false)
    }
  }

  return (
    <Card className="flex h-full flex-col">
      <CardHeader
        title={`${listing.brand} ${listing.name}`}
        subtitle={`${owner.name} · ${listing.place.name}`}
        action={<Badge tone={match.score >= 75 ? 'good' : 'neutral'}>{match.score}</Badge>}
      />
      <div className="flex-1 px-5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-ink-soft">
          <span className="inline-flex items-center gap-1">
            <MapPin size={12} />
            {km(distanceKm)}
          </span>
          <span>{rupees(listing.ratePerHour)}/hour</span>
          <span className="capitalize">{listing.condition}</span>
        </div>
        <div className="mt-3">
          {match.factors.map((f) => (
            <div key={f.label} className="py-1">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-[12.5px] font-medium">{f.label}</span>
                <span className="tnum text-[11px] text-ink-faint">
                  weight {Math.round(f.weight * 100)}%
                </span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-ink/[0.07]">
                <div
                  className="h-full rounded-full bg-leaf transition-[width] duration-500"
                  style={{ width: `${Math.round(f.score * 100)}%` }}
                />
              </div>
              <p className="mt-0.5 text-[11.5px] text-ink-soft">{f.detail}</p>
            </div>
          ))}
        </div>
      </div>
      <div className="px-5 pt-3 pb-5">
        <Divider className="mb-3" />
        <div className="flex items-center justify-between">
          <span className="tnum text-[17px] font-semibold">{rupees(estimatedTotal)}</span>
          <Button size="sm" onClick={book} disabled={booking}>
            {booking ? 'Booking…' : `Book ${hours} h`}
          </Button>
        </div>
      </div>
    </Card>
  )
}

// ----------------------------------------------------------------- owner

export function MyMachines() {
  const { account } = useAccount()
  const { data: listings, reload } = useLiveAsync(
    () => (account ? equipmentService.listingsOf(account.id) : Promise.resolve([])),
    [account?.id],
  )
  const { data: alerts } = useLiveAsync(() => equipmentService.demandAlerts(), [])

  const [adding, setAdding] = useState(false)
  const [category, setCategory] = useState<EquipmentCategory>('tractor')
  const [brand, setBrand] = useState('')
  const [name, setName] = useState('')
  const [rate, setRate] = useState(700)
  const [operator, setOperator] = useState(true)
  const [operatorRate, setOperatorRate] = useState(150)
  const [saving, setSaving] = useState(false)

  async function create() {
    if (!account) return
    setSaving(true)
    try {
      await equipmentService.createListing({
        ownerId: account.id,
        category,
        brand,
        name,
        ratePerHour: rate,
        condition: 'good',
        place: account.place,
        operatorAvailable: operator,
        operatorRatePerHour: operatorRate,
        transportAvailable: false,
        transportCharge: 0,
      })
      toast(`Listed ${brand} ${name}`)
      setAdding(false)
      setBrand('')
      setName('')
      reload()
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not list that', 'bad')
    } finally {
      setSaving(false)
    }
  }

  const relevant = (alerts ?? []).filter((a) =>
    (listings ?? []).some((l) => l.category === a.category),
  )

  return (
    <>
      <PageHeader
        title="My Machines"
        subtitle="What you list is what farmers within range can find and book."
        action={
          <Button onClick={() => setAdding((v) => !v)}>
            <Plus size={16} />
            Add a machine
          </Button>
        }
      />

      <div className="space-y-5 px-5 pb-8 sm:px-8">
        {adding ? (
          <Card className="fade-up">
            <CardHeader title="New listing" subtitle={`Based at ${account?.place.name}`} />
            <div className="grid gap-4 px-5 pb-5 sm:grid-cols-3">
              <Field label="Category">
                <Select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as EquipmentCategory)}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Make">
                <TextInput value={brand} onChange={(e) => setBrand(e.target.value)} placeholder="Mahindra" />
              </Field>
              <Field label="Model">
                <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="575 DI" />
              </Field>
              <Field label="Rate per hour (₹)">
                <TextInput
                  type="number"
                  min={0}
                  step={50}
                  value={rate}
                  onChange={(e) => setRate(Math.max(0, Number(e.target.value)))}
                />
              </Field>
              <Field label="Operator rate (₹/hour)">
                <TextInput
                  type="number"
                  min={0}
                  step={10}
                  value={operatorRate}
                  onChange={(e) => setOperatorRate(Math.max(0, Number(e.target.value)))}
                  disabled={!operator}
                />
              </Field>
              <label className="flex items-end gap-2 pb-2.5 text-[13px]">
                <input
                  type="checkbox"
                  checked={operator}
                  onChange={(e) => setOperator(e.target.checked)}
                  className="h-4 w-4 accent-[var(--color-forest)]"
                />
                I can supply an operator
              </label>
            </div>
            <div className="flex gap-2 px-5 pb-5">
              <Button onClick={create} disabled={saving}>
                {saving ? 'Listing…' : 'List it'}
              </Button>
              <Button variant="ghost" onClick={() => setAdding(false)}>
                Cancel
              </Button>
            </div>
          </Card>
        ) : null}

        {relevant.length ? (
          <Card className="border-earth/30 bg-earth-soft/50">
            <CardHeader
              title="Demand near you"
              subtitle="Clusters of open requests for machines you own"
              action={
                <Badge tone="warn">
                  <BellRing size={12} />
                  {relevant.length}
                </Badge>
              }
            />
            <ul className="divide-y divide-line px-5 pb-5">
              {relevant.map((a) => (
                <li key={`${a.category}-${a.fromDate}`} className="py-3">
                  <div className="text-[14px] font-medium capitalize">
                    {a.requests.length} farmers need a {a.category}
                  </div>
                  <div className="text-[12.5px] text-ink-soft">
                    Within {a.radiusKm} km of {a.centre.name}, {shortDay(a.fromDate)} to{' '}
                    {shortDay(a.toDate)} · {a.requests.reduce((s, r) => s + r.hours, 0)} hours of work
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        ) : null}

        {listings?.length ? (
          <Card>
            <CardHeader title="Listed" />
            <ul className="divide-y divide-line">
              {listings.map((l) => (
                <li key={l.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
                  <div className="min-w-0 flex-1">
                    <div className="text-[14px] font-medium">
                      {l.brand} {l.name}
                    </div>
                    <div className="text-[12.5px] text-ink-soft capitalize">
                      {l.category} · {l.condition}
                      {l.operatorAvailable ? ' · operator available' : ''}
                    </div>
                  </div>
                  <div className="tnum text-[14px] font-semibold">{rupees(l.ratePerHour)}/h</div>
                  <button
                    onClick={async () => {
                      await equipmentService.removeListing(l.id)
                      reload()
                    }}
                    className="rounded-md p-2 text-ink-faint hover:bg-ink/[0.05] hover:text-bad"
                    title="Remove listing"
                  >
                    <Trash2 size={15} />
                  </button>
                </li>
              ))}
            </ul>
            <div className="border-t border-line px-5 py-3">
              <Provenance>
                Farmers see these ranked against what they asked for. Nothing is promoted or
                sponsored — the score is distance, availability, price, your record, and whether you
                supply an operator.
              </Provenance>
            </div>
          </Card>
        ) : (
          <Card>
            <Empty
              title="No machines listed"
              detail="Add a machine and farmers searching nearby will find it."
              action={<Button onClick={() => setAdding(true)}>Add a machine</Button>}
            />
          </Card>
        )}
      </div>
    </>
  )
}
