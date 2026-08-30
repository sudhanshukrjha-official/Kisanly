import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, CalendarClock, MapPin, TrendingDown, TrendingUp, Truck, Users } from 'lucide-react'
import { PageHeader } from '@/layouts/AppShell'
import {
  Badge,
  Button,
  Card,
  Divider,
  Empty,
  Provenance,
  Skeleton,
} from '@/components/ui'
import { toast } from '@/components/Toaster'
import { useT } from '@/i18n'
import { useAccount } from '@/hooks/useAccount'
import { useLiveAsync } from '@/hooks/useAsync'
import { transportService } from '@/services/transport'
import { CROP_BY_ID } from '@/data/crops'
import { MANDI_BY_ID } from '@/data/geography'
import { askForSystemNotifications } from '@/lib/notify'
import { cn, day, km, percent, rupees, weight } from '@/lib/utils'
import type { LaneMatch, TripEconomics } from '@/types/domain'

/**
 * The transporter's inbox.
 *
 * They cannot price around the fill risk - the platform fixed the price and
 * their only lever is which requests they take (docs/adr/0006) - so this screen
 * owes them the arithmetic that lever turns on: what the trip earns, what it
 * costs, how full it is, and whether saying yes pulls the departure forward.
 *
 * It stops short of recommending. A platform that fixes the price and then
 * tells you to accept it has stopped being a marketplace.
 */

export function Requests() {
  const { t } = useT()
  const { account } = useAccount()
  const navigate = useNavigate()
  const [busy, setBusy] = useState<string | null>(null)

  const { data: lanes } = useLiveAsync(
    () => (account ? transportService.lanesOf(account.id) : Promise.resolve([])),
    [account?.id],
  )
  const { data: matches, loading, reload } = useLiveAsync(
    () => (account ? transportService.matchesFor(account.id) : Promise.resolve([])),
    [account?.id],
  )

  async function accept(match: LaneMatch) {
    setBusy(match.request.id)
    try {
      await transportService.acceptRequest(match.lane.id, match.request.id)
      toast(`${match.request.farmerName} is on your vehicle.`)
      reload()
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not accept', 'bad')
      reload()
    } finally {
      setBusy(null)
    }
  }

  const activeLanes = (lanes ?? []).filter((l) => l.active)
  const worthTaking = (matches ?? []).filter((m) => m.viable)
  const cannotPay = (matches ?? []).filter((m) => !m.viable)

  return (
    <>
      <PageHeader
        title={t('Requests')}
        subtitle={t('Farmers heading your way. The price is fixed — you decide whether the load is worth it.')}
        action={
          <Button
            variant="secondary"
            size="sm"
            onClick={async () => {
              const granted = await askForSystemNotifications()
              toast(
                granted
                  ? 'Alerts on. New requests will chime even with the tab in the background.'
                  : 'Your browser refused. The in-app popup and sound still work.',
                granted ? 'good' : 'bad',
              )
            }}
          >
            <Bell size={15} />
            {t('Alert me')}
          </Button>
        }
      />

      <div className="space-y-4 px-5 pb-10 sm:px-8">
        {!activeLanes.length ? (
          <Card>
            <Empty
              title={t('No active lanes')}
              detail="Requests reach you through a lane. Declare where you run and who you will collect from, and matching lots will land here."
              action={<Button onClick={() => navigate('/app/lanes')}>{t('Set up a lane')}</Button>}
            />
          </Card>
        ) : loading && !matches ? (
          <Skeleton className="h-40 w-full" />
        ) : worthTaking.length ? (
          <div className="space-y-3">
            {worthTaking.map((m) => (
              <MatchCard
                key={`${m.lane.id}-${m.request.id}`}
                match={m}
                busy={busy === m.request.id}
                onAccept={() => accept(m)}
              />
            ))}
            {cannotPay.length ? <CannotPay matches={cannotPay} /> : null}
          </div>
        ) : cannotPay.length ? (
          <>
            <Card>
              <Empty
                title={t('Nothing here pays on your vehicle')}
                detail="These requests are going your way, but the fare on each is fixed below what your vehicle costs to run the route. A smaller vehicle on this lane would take them."
              />
            </Card>
            <CannotPay matches={cannotPay} />
          </>
        ) : (
          <Card>
            <Empty
              title={t('Nothing waiting')}
              detail="No open request is going where your lanes go, or within the distance you collect from. Widening a lane's radius, or adding a lane to another mandi, is what changes that."
              action={<Button variant="secondary" onClick={() => navigate('/app/lanes')}>{t('Review lanes')}</Button>}
            />
          </Card>
        )}
      </div>
    </>
  )
}

/**
 * Requests that cannot pay on this vehicle, kept visible but out of the way.
 *
 * Hiding them entirely would leave a transporter staring at an empty screen
 * while lots go past their door, with no idea why. The reason is the useful
 * part: a dedicated hire is priced for the smallest vehicle that fits the lot,
 * so a big truck is simply the wrong tool for a small dedicated load.
 */
function CannotPay({ matches }: { matches: LaneMatch[] }) {
  const [open, setOpen] = useState(false)

  return (
    <Card className="border-dashed">
      <div className="p-4">
        <button
          onClick={() => setOpen((v) => !v)}
          className="flex w-full items-center justify-between gap-3 text-left"
        >
          <span className="text-[13px] font-medium text-ink-soft">
            {matches.length} request{matches.length > 1 ? 's' : ''} your vehicle cannot cover
          </span>
          <span className="text-[12px] text-ink-faint">{open ? 'Hide' : 'Why?'}</span>
        </button>

        {open ? (
          <ul className="mt-3 space-y-2.5 border-t border-line pt-3">
            {matches.map((m) => (
              <li key={`${m.lane.id}-${m.request.id}`}>
                <div className="text-[13px] text-ink">
                  {m.request.farmerName} · {weight(m.request.weightKg)} ·{' '}
                  <span className="tnum">{rupees(m.request.price)}</span>
                </div>
                <div className="text-[12px] leading-snug text-ink-faint">{m.unviableReason}</div>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </Card>
  )
}

function MatchCard({
  match,
  busy,
  onAccept,
}: {
  match: LaneMatch
  busy: boolean
  onAccept: () => void
}) {
  const { t } = useT()
  const { request, after, before } = match
  const crop = CROP_BY_ID.get(request.cropId)
  const mandi = MANDI_BY_ID.get(request.destinationMandiId)
  const pooled = request.transportType === 'pool'

  const marginDelta = before ? after.margin - before.margin : after.margin
  const profitable = after.margin >= 0

  return (
    <Card>
      <div className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              {pooled ? (
                <Users size={15} className="shrink-0 text-ink-faint" />
              ) : (
                <Truck size={15} className="shrink-0 text-ink-faint" />
              )}
              <h3 className="text-[15px] font-semibold tracking-tight text-ink">
                {request.farmerName}
              </h3>
              <Badge tone={pooled ? 'neutral' : 'forest'}>{t(pooled ? 'Pool' : 'Dedicated')}</Badge>
            </div>
            <p className="mt-1 text-[12.5px] text-ink-soft">
              {weight(request.weightKg)} {crop?.label ?? request.cropId} · {request.pickup.name} →{' '}
              {mandi?.label ?? '—'}
            </p>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-ink-faint">
              <span className="inline-flex items-center gap-1">
                <MapPin size={12} />
                {km(match.distanceFromBaseKm)} from your base
              </span>
              <span className="inline-flex items-center gap-1">
                <CalendarClock size={12} />
                window ends {day(request.windowEnd)}
              </span>
            </p>
          </div>
          <div className="text-right">
            <div className="tnum text-[22px] leading-none font-semibold tracking-tight text-ink">
              {rupees(request.price)}
            </div>
            <div className="text-[11.5px] text-ink-faint">{t('the farmer pays')}</div>
          </div>
        </div>

        {match.tightensDepartureTo ? (
          <div className="mt-3 flex items-start gap-2 rounded-[3px] bg-warn-soft px-3 py-2">
            <CalendarClock size={14} className="mt-0.5 shrink-0 text-warn" />
            <p className="text-[12px] leading-snug text-ink-soft">
              Taking this pulls your departure forward to{' '}
              <strong className="text-ink">{day(match.tightensDepartureTo)}</strong> — you lose the days
              you would have spent filling the rest of the vehicle.
            </p>
          </div>
        ) : null}

        <Divider className="my-4" />

        <div className="flex items-center justify-between gap-3">
          <span className="text-[12px] font-medium tracking-wide text-ink-faint uppercase">
            {t('Your trip if you accept')}
          </span>
          <span
            className={cn(
              'tnum inline-flex items-center gap-1 text-[13px] font-semibold',
              marginDelta >= 0 ? 'text-good' : 'text-bad',
            )}
          >
            {marginDelta >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
            {marginDelta >= 0 ? '+' : '−'}
            {rupees(Math.abs(marginDelta))}
          </span>
        </div>

        <EconomicsRow economics={after} />

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button onClick={onAccept} disabled={busy}>
            {busy ? t('Accepting…') : t('Accept')}
          </Button>
          <span className={cn('text-[12.5px]', profitable ? 'text-ink-soft' : 'text-bad')}>
            {profitable
              ? `Trip clears its costs by ${rupees(after.margin)}.`
              : `Trip is ${rupees(Math.abs(after.margin))} short of its costs at this fill.`}
          </span>
        </div>

        <Provenance className="mt-3">
          Accepting is final and reserves the space. The vehicle leaves by {day(after.departBy)} whether or
          not it fills — that commitment is what the farmer's fixed price buys.
        </Provenance>
      </div>
    </Card>
  )
}

function EconomicsRow({ economics }: { economics: TripEconomics }) {
  const { t } = useT()
  const fill = Math.max(0, Math.min(1, economics.fillFraction))
  const breakEvenFraction =
    economics.capacityKg > 0 ? Math.min(1, economics.breakEvenKg / economics.capacityKg) : 0

  return (
    <div className="mt-3">
      <div className="grid grid-cols-3 gap-2 text-center">
        <Cell label={t('Earns')} value={rupees(economics.revenue)} />
        <Cell label={t('Costs to run')} value={rupees(economics.cost)} />
        <Cell
          label={t('Margin')}
          value={rupees(economics.margin)}
          tone={economics.margin >= 0 ? 'good' : 'bad'}
        />
      </div>

      <div className="mt-3">
        <div className="flex items-baseline justify-between">
          <span className="text-[12px] text-ink-soft">
            {weight(economics.loadedKg)} of {weight(economics.capacityKg)}
          </span>
          <span className="tnum text-[12px] text-ink-faint">{percent(fill, 0)} full</span>
        </div>
        <div className="relative mt-1.5 h-2 overflow-hidden rounded-full bg-ink/[0.07]">
          <div
            className={cn('h-full rounded-full', economics.margin >= 0 ? 'bg-good' : 'bg-warn')}
            style={{ width: `${fill * 100}%` }}
          />
          {breakEvenFraction > 0 && breakEvenFraction < 1 ? (
            <div
              className="absolute inset-y-0 w-px bg-ink/50"
              style={{ left: `${breakEvenFraction * 100}%` }}
              title="Break-even fill"
            />
          ) : null}
        </div>
        <p className="mt-1 text-[11.5px] text-ink-faint">
          Break-even at about {weight(economics.breakEvenKg)} on this route — the mark on the bar.
        </p>
      </div>
    </div>
  )
}

function Cell({
  label,
  value,
  tone = 'default',
}: {
  label: string
  value: string
  tone?: 'default' | 'good' | 'bad'
}) {
  return (
    <div className="rounded-[3px] bg-mist/70 px-2 py-2.5">
      <div className="text-[11px] font-medium tracking-wide text-ink-faint uppercase">{label}</div>
      <div
        className={cn(
          'tnum mt-1 text-[14px] font-semibold',
          tone === 'good' ? 'text-good' : tone === 'bad' ? 'text-bad' : 'text-ink',
        )}
      >
        {value}
      </div>
    </div>
  )
}
