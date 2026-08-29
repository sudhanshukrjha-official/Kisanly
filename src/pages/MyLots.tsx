import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Check, Plus, Send, Trash2, X } from 'lucide-react'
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
  TextInput,
} from '@/components/ui'
import { useLiveAsync } from '@/hooks/useAsync'
import { useAccount } from '@/hooks/useAccount'
import { farmService } from '@/services/farm'
import { transportService } from '@/services/transport'
import { toast } from '@/components/Toaster'
import { CROPS } from '@/data/crops'
import { cropById } from '@/data/crops'
import { MANDI_BY_ID, MANDIS } from '@/data/geography'
import { tradableCommodities } from '@/data/prices'
import { day, rupees, shortDay, weight } from '@/lib/utils'
import type { HarvestLot, LotStatus, Quote } from '@/types/domain'

const STATUS: Record<LotStatus, { label: string; tone: 'neutral' | 'good' | 'warn' | 'forest' }> = {
  planned: { label: 'Planned', tone: 'neutral' },
  'seeking-transport': { label: 'Looking for transport', tone: 'warn' },
  booked: { label: 'Transport booked', tone: 'forest' },
  'in-transit': { label: 'In transit', tone: 'warn' },
  delivered: { label: 'Delivered', tone: 'good' },
}

const comparable = new Set(tradableCommodities())
const SELECTABLE_CROPS = CROPS.filter((c) => comparable.has(c.commodity))

export function MyLots() {
  const { account } = useAccount()
  const { data: lots, reload } = useLiveAsync(
    () => (account ? farmService.lotsOf(account.id) : Promise.resolve([])),
    [account?.id],
  )

  const [adding, setAdding] = useState(false)
  const [cropId, setCropId] = useState(SELECTABLE_CROPS[0]?.id ?? CROPS[0].id)
  const [weightKg, setWeightKg] = useState(500)
  const [harvestOn, setHarvestOn] = useState(new Date().toISOString().slice(0, 10))
  const [saving, setSaving] = useState(false)

  async function create() {
    if (!account) return
    setSaving(true)
    try {
      const lot = await farmService.createLot({
        farmerId: account.id,
        cropId,
        weightKg,
        harvestOn,
        pickup: account.place,
      })
      toast(`Added ${weight(lot.weightKg)} of ${cropById(lot.cropId).label.toLowerCase()}`)
      setAdding(false)
      reload()
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not add that lot', 'bad')
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <PageHeader
        title="My Lots"
        subtitle="A lot is a quantity of one crop with a harvest date. Everything else in FarmApp hangs off it."
        action={
          <Button onClick={() => setAdding((v) => !v)}>
            <Plus size={16} />
            Add a lot
          </Button>
        }
      />

      <div className="space-y-5 px-5 pb-8 sm:px-8">
        {adding ? (
          <Card className="fade-up">
            <CardHeader
              title="New harvest lot"
              subtitle={`Picked up from ${account?.place.name ?? 'your village'}`}
            />
            <div className="grid gap-4 px-5 pb-5 sm:grid-cols-3">
              <Field label="Crop" hint="Crops two or more mandis priced today">
                <Select value={cropId} onChange={(e) => setCropId(e.target.value)}>
                  {SELECTABLE_CROPS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Quantity (kg)">
                <TextInput
                  type="number"
                  min={10}
                  step={10}
                  value={weightKg}
                  onChange={(e) => setWeightKg(Math.max(10, Number(e.target.value)))}
                />
              </Field>
              <Field label="Harvest date">
                <TextInput
                  type="date"
                  value={harvestOn}
                  onChange={(e) => setHarvestOn(e.target.value)}
                />
              </Field>
            </div>
            <div className="flex gap-2 px-5 pb-5">
              <Button onClick={create} disabled={saving}>
                {saving ? 'Saving…' : 'Add lot'}
              </Button>
              <Button variant="ghost" onClick={() => setAdding(false)}>
                Cancel
              </Button>
            </div>
          </Card>
        ) : null}

        {lots?.length ? (
          lots.map((lot) => <LotCard key={lot.id} lot={lot} onChange={reload} />)
        ) : (
          <Card>
            <Empty
              title="No lots yet"
              detail="Add what you are about to harvest. FarmApp will rank the mandis you can reach, and transporters will be able to quote on it."
              action={<Button onClick={() => setAdding(true)}>Add your first lot</Button>}
            />
          </Card>
        )}
      </div>
    </>
  )
}

function LotCard({ lot, onChange }: { lot: HarvestLot; onChange: () => void }) {
  const navigate = useNavigate()
  const crop = cropById(lot.cropId)
  const status = STATUS[lot.status]

  const { data: requests, reload: reloadRequests } = useLiveAsync(
    () => transportService.requestsOf(lot.farmerId),
    [lot.farmerId],
  )
  const request = requests?.find((r) => r.lotId === lot.id && r.status !== 'cancelled')

  const { data: quotes, reload: reloadQuotes } = useLiveAsync(
    () => (request ? transportService.quotesFor(request.id) : Promise.resolve([])),
    [request?.id],
  )

  const [publishing, setPublishing] = useState(false)
  const [mandiId, setMandiId] = useState(MANDIS[0].id)
  const [pickupHour, setPickupHour] = useState(6)

  async function publish() {
    setPublishing(true)
    try {
      const start = new Date(lot.harvestOn)
      start.setHours(pickupHour, 0, 0, 0)
      const end = new Date(start)
      end.setHours(pickupHour + 4)
      await transportService.publishRequest({
        lot,
        destinationMandiId: mandiId,
        windowStart: start.toISOString(),
        windowEnd: end.toISOString(),
      })
      toast('Lot published — transporters can now quote on it')
      reloadRequests()
      onChange()
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not publish that lot', 'bad')
    } finally {
      setPublishing(false)
    }
  }

  async function accept(quote: Quote) {
    try {
      const trip = await transportService.acceptQuote(quote.id)
      toast(`Booked at ${rupees(quote.price)} — your truck now shows spare capacity to others`)
      onChange()
      navigate(`/app/trips/${trip.id}`)
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not accept that quote', 'bad')
    }
  }

  const pending = (quotes ?? []).filter((q) => q.status === 'pending')

  return (
    <Card>
      <div className="flex flex-wrap items-center gap-4 px-5 py-4">
        <div className="min-w-0 flex-1">
          <div className="text-[15px] font-medium">
            {weight(lot.weightKg)} {crop.label.toLowerCase()}
          </div>
          <div className="text-[12.5px] text-ink-soft">
            {lot.pickup.name} · harvest {day(lot.harvestOn)}
          </div>
        </div>
        <Badge tone={status.tone}>{status.label}</Badge>
        <Button size="sm" variant="secondary" onClick={() => navigate(`/app/mandis?lot=${lot.id}`)}>
          Compare mandis
        </Button>
        {lot.status === 'planned' ? (
          <button
            onClick={async () => {
              await farmService.deleteLot(lot.id)
              onChange()
            }}
            className="rounded-md p-2 text-ink-faint hover:bg-black/5 hover:text-bad"
            title="Delete lot"
          >
            <Trash2 size={15} />
          </button>
        ) : null}
      </div>

      {lot.status === 'planned' && !request ? (
        <div className="border-t border-line px-5 py-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Send it to" hint="Compare mandis first if you are unsure">
              <Select value={mandiId} onChange={(e) => setMandiId(e.target.value)}>
                {MANDIS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label} · {m.district}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Pickup from">
              <Select value={pickupHour} onChange={(e) => setPickupHour(Number(e.target.value))}>
                {[4, 5, 6, 7, 8, 9, 10, 12, 14, 16].map((h) => (
                  <option key={h} value={h}>
                    {h}:00
                  </option>
                ))}
              </Select>
            </Field>
            <div className="flex items-end">
              <Button className="w-full" onClick={publish} disabled={publishing}>
                <Send size={15} />
                {publishing ? 'Publishing…' : 'Ask for transport'}
              </Button>
            </div>
          </div>
          <Provenance className="mt-3">
            Publishing puts this lot in front of every transporter registered on this device. They
            quote a price; you decide.
          </Provenance>
        </div>
      ) : null}

      {request && request.status === 'open' ? (
        <div className="border-t border-line px-5 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-[13.5px]">
              Waiting for quotes · to{' '}
              <strong className="font-medium">
                {MANDI_BY_ID.get(request.destinationMandiId)?.label}
              </strong>{' '}
              · pickup {shortDay(request.windowStart)}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[12.5px] text-ink-faint">
                Hire-rate reference {rupees(transportService.referencePrice(request))}
              </span>
              <Button
                size="sm"
                variant="ghost"
                onClick={async () => {
                  await transportService.cancelRequest(request.id)
                  reloadRequests()
                  onChange()
                }}
              >
                <X size={14} />
                Withdraw
              </Button>
            </div>
          </div>

          {pending.length ? (
            <>
              <Divider className="my-3" />
              <ul className="space-y-2">
                {pending.map((quote) => (
                  <li
                    key={quote.id}
                    className="flex flex-wrap items-center gap-3 rounded-lg border border-line px-4 py-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="tnum text-[15px] font-semibold">{rupees(quote.price)}</div>
                      {quote.note ? (
                        <div className="text-[12.5px] text-ink-soft">{quote.note}</div>
                      ) : null}
                    </div>
                    <Button size="sm" onClick={() => accept(quote)}>
                      <Check size={14} />
                      Accept
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={async () => {
                        await transportService.declineQuote(quote.id)
                        reloadQuotes()
                      }}
                    >
                      Decline
                    </Button>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="mt-3 text-[13px] text-ink-soft">
              No quotes yet. Sign in as a transporter in another tab to quote on it.
            </p>
          )}
        </div>
      ) : null}
    </Card>
  )
}
