import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, BellOff, CheckCircle2, Truck, Users, X } from 'lucide-react'
import { useAccount } from '@/hooks/useAccount'
import { useLiveAsync } from '@/hooks/useAsync'
import { transportService } from '@/services/transport'
import { CROP_BY_ID } from '@/data/crops'
import { MANDI_BY_ID } from '@/data/geography'
import { useT } from '@/i18n'
import { isMuted, playChime, setMuted, systemNotify } from '@/lib/notify'
import { cn, day, km, rupees, weight } from '@/lib/utils'

/**
 * The pop-up that tells you something arrived.
 *
 * A transporter is not sitting on the Requests screen waiting - they are
 * driving, or on the dashboard, or have the tab in the background. A pooled
 * vehicle fills over days (docs/adr/0007), so the moment a matching request
 * lands is the moment that matters, and it has to reach them wherever they are.
 *
 * The farmer gets the mirror of it: their lot has been picked up by somebody.
 *
 * Mounted in the shell so it works on every screen. It notices arrivals by
 * diffing ids against what it has already seen, and it seeds that set on first
 * load without announcing anything - otherwise every page refresh would shout
 * about requests you looked at yesterday.
 */

interface Alert {
  id: string
  kind: 'request' | 'accepted'
  title: string
  lines: string[]
  action: { label: string; to: string }
}

export function LiveAlerts() {
  const { t } = useT()
  const { account } = useAccount()
  const navigate = useNavigate()
  const [alerts, setAlerts] = useState<Alert[]>([])
  const [muted, setMutedState] = useState(() => isMuted())

  const seen = useRef<Set<string> | null>(null)
  const role = account?.role

  // Reset the seen set when the acting account changes, so switching from the
  // farmer to the transporter mid-demo does not replay the farmer's history.
  useEffect(() => {
    seen.current = null
    setAlerts([])
  }, [account?.id])

  const { data: matches } = useLiveAsync(
    () =>
      account && role === 'transporter'
        ? transportService.matchesFor(account.id)
        : Promise.resolve([]),
    [account?.id, role],
  )

  const { data: requests } = useLiveAsync(
    () =>
      account && role === 'farmer' ? transportService.requestsOf(account.id) : Promise.resolve([]),
    [account?.id, role],
  )

  useEffect(() => {
    if (!account) return

    const incoming: Alert[] = []

    if (role === 'transporter') {
      for (const m of matches ?? []) {
        if (!m.viable) continue
        const crop = CROP_BY_ID.get(m.request.cropId)
        incoming.push({
          id: `req:${m.request.id}`,
          kind: 'request',
          title: `${m.request.farmerName} wants a ${m.request.transportType === 'pool' ? 'pooled' : 'dedicated'} pickup`,
          lines: [
            `${weight(m.request.weightKg)} ${crop?.label ?? ''} · ${m.request.pickup.name} → ${
              MANDI_BY_ID.get(m.request.destinationMandiId)?.label ?? ''
            }`,
            `${rupees(m.request.price)} · ${km(m.distanceFromBaseKm)} from your base · window ends ${day(
              m.request.windowEnd,
            )}`,
          ],
          action: { label: t('Open requests'), to: '/app/requests' },
        })
      }
    }

    if (role === 'farmer') {
      for (const r of requests ?? []) {
        if (r.status !== 'accepted') continue
        incoming.push({
          id: `acc:${r.id}`,
          kind: 'accepted',
          title: t('A transporter took your lot'),
          lines: [
            `${weight(r.weightKg)} ${CROP_BY_ID.get(r.cropId)?.label ?? ''} → ${
              MANDI_BY_ID.get(r.destinationMandiId)?.label ?? ''
            }`,
            `${rupees(r.price)}, fixed. Leaves by ${day(r.windowEnd)}.`,
          ],
          action: { label: t('See the trip'), to: '/app/trips' },
        })
      }
    }

    // First pass after a sign-in or an account switch: remember, do not shout.
    if (seen.current === null) {
      seen.current = new Set(incoming.map((a) => a.id))
      return
    }

    const fresh = incoming.filter((a) => !seen.current!.has(a.id))
    if (!fresh.length) return

    for (const a of fresh) seen.current.add(a.id)
    setAlerts((current) => [...fresh, ...current].slice(0, 3))
    playChime()
    systemNotify(fresh[0].title, fresh[0].lines[0])
  }, [account, role, matches, requests, t])

  if (!alerts.length) return null

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-50 flex flex-col items-center gap-2 px-3 pt-3 sm:items-end sm:px-4">
      {alerts.map((alert) => (
        <div
          key={alert.id}
          role="status"
          className="fade-up pointer-events-auto w-full max-w-sm rounded-[4px] border border-line bg-surface p-4 shadow-[0_24px_60px_-28px_rgba(23,32,28,0.45)]"
        >
          <div className="flex items-start gap-3">
            <span
              className={cn(
                'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full',
                alert.kind === 'request' ? 'bg-leaf-soft text-forest' : 'bg-good-soft text-good',
              )}
            >
              {alert.kind === 'request' ? (
                alert.title.includes('pooled') ? (
                  <Users size={16} />
                ) : (
                  <Truck size={16} />
                )
              ) : (
                <CheckCircle2 size={16} />
              )}
            </span>

            <div className="min-w-0 flex-1">
              <p className="text-[13.5px] font-semibold text-ink">{alert.title}</p>
              {alert.lines.map((line) => (
                <p key={line} className="mt-0.5 text-[12px] leading-snug text-ink-soft">
                  {line}
                </p>
              ))}
              <div className="mt-2.5 flex items-center gap-2">
                <button
                  onClick={() => {
                    navigate(alert.action.to)
                    setAlerts((c) => c.filter((a) => a.id !== alert.id))
                  }}
                  className="h-8 rounded-[3px] bg-forest px-3 text-[12.5px] font-medium text-canvas hover:bg-forest-deep"
                >
                  {alert.action.label}
                </button>
                <button
                  onClick={() => {
                    const next = !muted
                    setMuted(next)
                    setMutedState(next)
                  }}
                  title={t(muted ? 'Unmute the alert sound' : 'Mute the alert sound')}
                  className="flex h-8 w-8 items-center justify-center rounded-[3px] text-ink-faint hover:bg-ink/[0.04] hover:text-ink"
                >
                  {muted ? <BellOff size={15} /> : <Bell size={15} />}
                </button>
              </div>
            </div>

            <button
              onClick={() => setAlerts((c) => c.filter((a) => a.id !== alert.id))}
              aria-label={t('Dismiss')}
              className="-mt-1 -mr-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-[3px] text-ink-faint hover:bg-ink/[0.04] hover:text-ink"
            >
              <X size={15} />
            </button>
          </div>
        </div>
      ))}
    </div>
  )
}
