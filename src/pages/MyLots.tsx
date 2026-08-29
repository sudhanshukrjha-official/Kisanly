import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { PageHeader } from '@/layouts/AppShell'
import { Badge, Button, Card, CardHeader, Empty, Field, Select, TextInput } from '@/components/ui'
import { useLiveAsync } from '@/hooks/useAsync'
import { farmService } from '@/services/farm'
import { toast } from '@/components/Toaster'
import { cropById } from '@/data/crops'
import { YOUR_FIELD } from '@/data/seed'
import { day, weight } from '@/lib/utils'
import type { LotStatus } from '@/types/domain'
import { useSession } from '@/store/session'

const STATUS: Record<LotStatus, { label: string; tone: 'neutral' | 'good' | 'warn' | 'forest' }> = {
  planned: { label: 'Planned', tone: 'neutral' },
  'planning-transport': { label: 'Planning transport', tone: 'warn' },
  booked: { label: 'Transport booked', tone: 'forest' },
  'in-transit': { label: 'In transit', tone: 'warn' },
  sold: { label: 'Sold', tone: 'good' },
}

export function MyLots() {
  const navigate = useNavigate()
  const setActiveLot = useSession((s) => s.setActiveLot)
  const { data: lots, reload } = useLiveAsync(() => farmService.myLots(), [])
  const { data: fields } = useLiveAsync(() => farmService.myFields(), [])

  const [adding, setAdding] = useState(false)
  const [fieldId, setFieldId] = useState(YOUR_FIELD.id)
  const [weightKg, setWeightKg] = useState(650)
  const [harvestOn, setHarvestOn] = useState('2026-08-30')
  const [saving, setSaving] = useState(false)

  async function create() {
    setSaving(true)
    try {
      const lot = await farmService.createLot({ fieldId, weightKg, harvestOn })
      toast(`Added ${weight(lot.weightKg)} of ${cropById(lot.cropId).label.toLowerCase()}`)
      setAdding(false)
      setActiveLot(lot.id)
      reload()
      navigate('/app/transport')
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
        subtitle="A lot is a quantity of one crop from one field, with a harvest date. Everything else in FarmApp hangs off it."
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
            <CardHeader title="New harvest lot" />
            <div className="grid gap-4 px-5 pb-5 sm:grid-cols-3">
              <Field label="Field">
                <Select value={fieldId} onChange={(e) => setFieldId(e.target.value)}>
                  {(fields ?? []).map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name} · {cropById(f.cropId).label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Quantity (kg)">
                <TextInput
                  type="number"
                  min={50}
                  step={50}
                  value={weightKg}
                  onChange={(e) => setWeightKg(Math.max(50, Number(e.target.value)))}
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
                {saving ? 'Saving…' : 'Add and plan transport'}
              </Button>
              <Button variant="ghost" onClick={() => setAdding(false)}>
                Cancel
              </Button>
            </div>
          </Card>
        ) : null}

        <Card>
          {lots?.length ? (
            <ul className="divide-y divide-line">
              {lots.map((lot) => {
                const crop = cropById(lot.cropId)
                const status = STATUS[lot.status]
                return (
                  <li key={lot.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
                    <div className="min-w-0 flex-1">
                      <div className="text-[14.5px] font-medium">
                        {weight(lot.weightKg)} {crop.label.toLowerCase()}
                      </div>
                      <div className="text-[12.5px] text-ink-soft">
                        {lot.pickup.name} · harvest {day(lot.harvestOn)}
                      </div>
                    </div>
                    <Badge tone={status.tone}>{status.label}</Badge>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setActiveLot(lot.id)
                        navigate('/app/transport')
                      }}
                    >
                      Plan
                    </Button>
                  </li>
                )
              })}
            </ul>
          ) : (
            <Empty
              title="No lots yet"
              detail="Add what you are about to harvest and FarmApp will price the whole journey."
              action={<Button onClick={() => setAdding(true)}>Add a lot</Button>}
            />
          )}
        </Card>
      </div>
    </>
  )
}
