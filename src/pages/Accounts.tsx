import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BarChart3, Boxes, Plus, Sprout, Truck, UserRound } from 'lucide-react'
import { Badge, Button, Card, CardHeader, Field, Provenance, Select, TextInput } from '@/components/ui'
import { useT } from '@/i18n'
import { useLiveAsync } from '@/hooks/useAsync'
import { accountService } from '@/services/accounts'
import { useSession } from '@/store/session'
import { toast } from '@/components/Toaster'
import { VILLAGES } from '@/data/geography'
import { VEHICLE_CLASSES } from '@/data/vehicles'
import { initials } from '@/lib/utils'
import type { Role, VehicleKind } from '@/types/domain'

const ROLES: { role: Role; label: string; blurb: string; icon: typeof Sprout }[] = [
  { role: 'farmer', label: 'Farmer', blurb: 'Add lots, compare mandis, book or share transport', icon: Sprout },
  { role: 'transporter', label: 'Transporter', blurb: 'Declare your lanes and run trips', icon: Truck },
  { role: 'owner', label: 'Equipment owner', blurb: 'List machinery and see nearby demand', icon: Boxes },
  { role: 'admin', label: 'Administrator', blurb: 'Watch activity across the district', icon: BarChart3 },
]

const ROLE_LABEL: Record<Role, string> = {
  farmer: 'Farmer',
  transporter: 'Transporter',
  owner: 'Equipment owner',
  admin: 'Administrator',
}

export function Accounts() {
  const { t } = useT()
  const navigate = useNavigate()
  const signIn = useSession((s) => s.signIn)
  const { data: accounts, reload } = useLiveAsync(() => accountService.all(), [])

  const [creating, setCreating] = useState(false)
  const [role, setRole] = useState<Role>('farmer')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [villageName, setVillageName] = useState(VILLAGES[0].name)
  const [vehicleKind, setVehicleKind] = useState<VehicleKind>('mini-truck')
  const [registration, setRegistration] = useState('')
  const [saving, setSaving] = useState(false)

  const hasAccounts = (accounts?.length ?? 0) > 0

  async function register() {
    setSaving(true)
    try {
      const village = VILLAGES.find((v) => v.name === villageName) ?? VILLAGES[0]
      const account = await accountService.register({
        name,
        phone,
        role,
        villageName,
        place: village,
        vehicle: role === 'transporter' ? { kind: vehicleKind, registration } : undefined,
      })
      toast(`Welcome, ${account.name}`)
      signIn(account.id)
      reload()
      navigate('/app')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not create that account', 'bad')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex min-h-dvh items-center justify-center px-5 py-12">
      <div className="w-full max-w-lg">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-[3px] bg-forest">
            <Sprout size={16} className="text-canvas" />
          </div>
          <span className="text-[15px] font-semibold tracking-tight">Kisanly</span>
        </div>

        <h1 className="mt-6 text-[26px] leading-tight font-semibold tracking-tight">
          {t(hasAccounts ? 'Who is using the app?' : 'Create the first account')}
        </h1>
        <p className="mt-2 text-[14px] leading-relaxed text-ink-soft">
          {hasAccounts
            ? 'Everyone registered on this device shares one district. A lot you add as a farmer is visible to a transporter, and a truck they book is visible to the farmer down the road.'
            : 'Nothing exists yet — no farmers, no lots, no trucks. Register, add what is real, and the platform fills up from there.'}
        </p>

        {hasAccounts && !creating ? (
          <Card className="mt-6 overflow-hidden">
            <ul className="divide-y divide-line">
              {accounts!.map((account) => (
                <li key={account.id}>
                  <button
                    onClick={() => {
                      signIn(account.id)
                      navigate('/app')
                    }}
                    className="flex w-full items-center gap-3.5 px-5 py-4 text-left transition-colors hover:bg-leaf-soft/50"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-forest text-[12px] font-semibold text-canvas">
                      {initials(account.name)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[14.5px] font-medium text-ink">{account.name}</span>
                      <span className="block truncate text-[12.5px] text-ink-soft">
                        {ROLE_LABEL[account.role]} · {account.place.name}
                        {account.completedTrips ? ` · ${account.completedTrips} completed` : ''}
                      </span>
                    </span>
                    {account.verified ? <Badge tone="good">Verified</Badge> : null}
                  </button>
                </li>
              ))}
            </ul>
            <div className="border-t border-line p-3">
              <Button variant="secondary" className="w-full" onClick={() => setCreating(true)}>
                <Plus size={15} />
                Create another account
              </Button>
            </div>
          </Card>
        ) : (
          <Card className="mt-6">
            <CardHeader
              title={t('New account')}
              subtitle={t('No password — there is no server to authenticate against')}
              action={
                hasAccounts ? (
                  <Button variant="ghost" size="sm" onClick={() => setCreating(false)}>
                    Back
                  </Button>
                ) : null
              }
            />
            <div className="space-y-4 px-5 pb-5">
              <div>
                <span className="text-[12.5px] font-medium text-ink-soft">{t('I am a...')}</span>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {ROLES.map(({ role: r, label, blurb, icon: Icon }) => (
                    <button
                      key={r}
                      onClick={() => setRole(r)}
                      className={`flex items-start gap-2.5 rounded-[3px] border px-3 py-2.5 text-left transition-colors ${
                        role === r
                          ? 'border-forest bg-leaf-soft'
                          : 'border-line hover:border-ink-faint'
                      }`}
                    >
                      <Icon size={16} className={role === r ? 'mt-0.5 text-forest' : 'mt-0.5 text-ink-faint'} />
                      <span>
                        <span className="block text-[13.5px] font-medium">{label}</span>
                        <span className="block text-[11.5px] leading-snug text-ink-soft">{blurb}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <Field label={t('Name')}>
                <TextInput
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t('Your name')}
                  autoComplete="off"
                />
              </Field>

              <Field label={t('Phone number')} hint={t('Used only to tell accounts apart on this device')}>
                <TextInput
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 …"
                  inputMode="tel"
                  autoComplete="off"
                />
              </Field>

              <Field label={t('Village')} hint={t('Where your lots are picked up from')}>
                <Select value={villageName} onChange={(e) => setVillageName(e.target.value)}>
                  {VILLAGES.map((v) => (
                    <option key={v.name} value={v.name}>
                      {v.name}
                      {v.taluka ? ` · ${v.taluka} taluka` : ''}
                    </option>
                  ))}
                </Select>
              </Field>

              {role === 'transporter' ? (
                <div className="grid gap-4 rounded-[3px] bg-canvas px-4 py-4 sm:grid-cols-2">
                  <Field label={t('Vehicle')}>
                    <Select
                      value={vehicleKind}
                      onChange={(e) => setVehicleKind(e.target.value as VehicleKind)}
                    >
                      {VEHICLE_CLASSES.map((vc) => (
                        <option key={vc.kind} value={vc.kind}>
                          {vc.label} · {vc.capacityKg} kg
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Registration">
                    <TextInput
                      value={registration}
                      onChange={(e) => setRegistration(e.target.value)}
                      placeholder="MH 15 AB 1234"
                      autoComplete="off"
                    />
                  </Field>
                </div>
              ) : null}

              <Button className="w-full" onClick={register} disabled={saving}>
                <UserRound size={15} />
                {saving ? t('Creating…') : t('Create account and continue')}
              </Button>
            </div>
          </Card>
        )}

        <Provenance className="mt-4">
          Accounts live in this browser only. Mandi prices are real, from the Government of India
          Agmarknet feed; everything else in the app is put there by the people using it.
        </Provenance>
      </div>
    </div>
  )
}
