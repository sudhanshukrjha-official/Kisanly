import { useEffect, useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  BarChart3,
  Boxes,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  Navigation,
  Route as RouteIcon,
  Sprout,
  Store,
  Tractor,
  X,
} from 'lucide-react'
import { LiveAlerts } from '@/components/LiveAlerts'
import { Mark } from '@/components/MarketingNav'
import { PreferenceToggles } from '@/components/Preferences'
import { useT } from '@/i18n'
import { useSession } from '@/store/session'
import { useAccount } from '@/hooks/useAccount'
import { PRICE_SOURCE } from '@/data/prices'
import { advanceDays, clockOffsetDays, currentDate, resetClock, subscribe } from '@/services/db'
import { cn, initials } from '@/lib/utils'
import type { Role } from '@/types/domain'

/**
 * The product shell.
 *
 * Same structure and the same routes as before the redesign - the marketing
 * pages and the product simply share one visual language now. Density is not
 * sacrificed for it: a dashboard has work to do that a landing page does not,
 * so the type is smaller and the spacing tighter, while the palette, the
 * hairlines and the squared corners are identical.
 */

interface NavItem {
  to: string
  label: string
  icon: typeof LayoutDashboard
  roles: Role[]
}

const NAV: NavItem[] = [
  { to: '/app', label: 'Dashboard', icon: LayoutDashboard, roles: ['farmer', 'transporter', 'owner', 'admin'] },
  { to: '/app/lots', label: 'My Lots', icon: Sprout, roles: ['farmer'] },
  { to: '/app/mandis', label: 'Send to Market', icon: Store, roles: ['farmer'] },
  { to: '/app/equipment', label: 'Equipment', icon: Tractor, roles: ['farmer'] },
  { to: '/app/requests', label: 'Requests', icon: Inbox, roles: ['transporter'] },
  { to: '/app/lanes', label: 'My Lanes', icon: RouteIcon, roles: ['transporter'] },
  { to: '/app/trips', label: 'Trips', icon: Navigation, roles: ['farmer', 'transporter'] },
  { to: '/app/machines', label: 'My Machines', icon: Boxes, roles: ['owner'] },
  { to: '/app/admin', label: 'Platform', icon: BarChart3, roles: ['admin'] },
]

const ROLE_LABEL: Record<Role, string> = {
  farmer: 'Farmer',
  transporter: 'Transporter',
  owner: 'Equipment owner',
  admin: 'Administrator',
}

export function AppShell() {
  const { t } = useT()
  const { account } = useAccount()
  const signOut = useSession((s) => s.signOut)
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)

  const items = NAV.filter((n) => (account ? n.roles.includes(account.role) : false))

  return (
    <div className="min-h-dvh bg-canvas lg:flex">
      {/* Mounted here so an arriving request reaches the transporter on
          whichever screen they happen to be on. */}
      <LiveAlerts />

      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-canvas/90 px-5 py-3 backdrop-blur-md lg:hidden">
        <Brand />
        <div className="flex items-center gap-1">
          <PreferenceToggles />
        <button
          onClick={() => setOpen((v) => !v)}
          className="-mr-2 flex h-11 w-11 items-center justify-center rounded-full text-ink transition-colors hover:bg-ink/[0.05]"
          aria-label={open ? t('Close menu') : t('Open menu')}
          aria-expanded={open}
        >
          {open ? <X size={19} /> : <Menu size={19} />}
        </button>
        </div>
      </header>

      {open ? (
        <nav className="fade-up border-b border-line bg-canvas px-5 py-2 lg:hidden">
          <NavList items={items} onNavigate={() => setOpen(false)} />
          <div className="mt-4">
            <DemoClock />
            <button
              onClick={() => {
                signOut()
                navigate('/accounts')
              }}
              className="mt-5 mb-2 flex w-full items-center gap-2.5 border-t border-line pt-4 text-[14px] text-ink-soft transition-colors hover:text-ink"
            >
              <LogOut size={16} />
              {t('Switch account')}
            </button>
          </div>
        </nav>
      ) : null}

      <aside className="sticky top-0 hidden h-dvh w-[262px] shrink-0 flex-col border-r border-line px-5 py-6 lg:flex">
        <Brand />

        <div className="mt-9 flex-1">
          <NavList items={items} />
        </div>

        <div className="flex justify-start pb-3">
          <PreferenceToggles className="-ml-2" />
        </div>

        <div className="pb-4">
          <DemoClock />
        </div>

        <div className="border-t border-line pt-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-full border border-line-strong text-[11px] font-medium text-ink">
              {account ? initials(account.name) : '—'}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-medium tracking-[-0.01em] text-ink">
                {account?.name ?? '—'}
              </div>
              <div className="text-[11.5px] text-ink-faint">
                {account ? `${t(ROLE_LABEL[account.role])} · ${account.place.name}` : ''}
              </div>
            </div>
            <button
              onClick={() => {
                signOut()
                navigate('/accounts')
              }}
              title={t('Switch account')}
              className="flex h-8 w-8 items-center justify-center rounded-full text-ink-faint transition-colors hover:bg-ink/[0.05] hover:text-ink"
            >
              <LogOut size={15} />
            </button>
          </div>
          <p className="mt-4 text-[10.5px] leading-relaxed text-ink-faint">
            Agmarknet {PRICE_SOURCE.arrivalDate}
          </p>
        </div>
      </aside>

      <main className="min-w-0 flex-1 pb-20">
        <Outlet />
      </main>
    </div>
  )
}

/**
 * The demo clock.
 *
 * A pool fills over two or three days (docs/adr/0007) and nobody is going to
 * watch that happen. Every timestamp in the app goes through one `now()`, so
 * moving this moves the whole world - including the deadline at which a trip
 * departs whether or not it filled.
 *
 * It says what it is. A hidden time offset would make every date on screen a
 * quiet lie.
 */
function DemoClock() {
  const { t, lang } = useT()
  const [, setTick] = useState(0)
  useEffect(() => subscribe(() => setTick((t) => t + 1)), [])

  const offset = clockOffsetDays()
  const label = currentDate().toLocaleDateString(lang === 'hi' ? 'hi-IN-u-nu-latn' : 'en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })

  return (
    <div className="border-t border-line pt-4">
      <div className="flex items-baseline justify-between gap-2">
        <span className="eyebrow text-ink-faint">{t('Demo clock')}</span>
        {offset > 0 ? (
          <span className="tnum text-[10.5px] text-ink-faint">+{Math.round(offset)}d</span>
        ) : null}
      </div>
      <div className="tnum mt-2 text-[15px] font-medium tracking-[-0.02em] text-ink">{label}</div>
      <div className="mt-3 flex gap-2">
        <button
          onClick={() => advanceDays(1)}
          className="h-9 flex-1 rounded-full border border-line-strong text-[11.5px] font-medium text-ink-soft transition-colors hover:border-ink hover:text-ink"
        >
          {t('+1 day')}
        </button>
        {offset > 0 ? (
          <button
            onClick={resetClock}
            className="h-9 rounded-full border border-line px-3.5 text-[11.5px] font-medium text-ink-faint transition-colors hover:border-ink-faint hover:text-ink"
          >
            {t('Reset')}
          </button>
        ) : null}
      </div>
    </div>
  )
}

function Brand() {
  return (
    <div className="flex items-center gap-2.5">
      <Mark />
      <span className="text-[15px] font-medium tracking-[-0.02em] text-ink">Kisanly</span>
    </div>
  )
}

/**
 * Navigation. The active item is marked with a rule and a weight change rather
 * than a filled pill - the same restraint the rest of the design uses.
 */
function NavList({ items, onNavigate }: { items: NavItem[]; onNavigate?: () => void }) {
  const { t } = useT()
  return (
    <ul>
      {items.map(({ to, label, icon: Icon }) => (
        <li key={to}>
          <NavLink
            to={to}
            end={to === '/app'}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                'group relative flex items-center gap-3 py-2.5 text-[13.5px] tracking-[-0.01em] transition-colors lg:pl-4',
                isActive ? 'font-medium text-ink' : 'text-ink-soft hover:text-ink',
              )
            }
          >
            {({ isActive }) => (
              <>
                <span
                  aria-hidden="true"
                  className={cn(
                    'absolute left-0 hidden h-4 w-px transition-colors lg:block',
                    isActive ? 'bg-leaf' : 'bg-transparent group-hover:bg-line-strong',
                  )}
                />
                <Icon
                  size={16}
                  strokeWidth={1.75}
                  className={isActive ? 'text-leaf' : 'text-ink-faint'}
                />
                {t(label)}
              </>
            )}
          </NavLink>
        </li>
      ))}
    </ul>
  )
}

/**
 * The heading every product screen opens with. Larger and quieter than before,
 * with a hairline under it so a screen reads as a section of a document.
 */
export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string
  subtitle?: string
  action?: React.ReactNode
}) {
  return (
    <div className="border-b border-line px-5 pt-9 pb-7 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div className="min-w-0">
          <h1 className="text-[clamp(26px,3vw,34px)] leading-[1.05] font-medium tracking-[-0.035em] text-ink">
            {title}
          </h1>
          {subtitle ? (
            <p className="mt-3 max-w-2xl text-[14px] leading-relaxed text-ink-soft">{subtitle}</p>
          ) : null}
        </div>
        {action}
      </div>
    </div>
  )
}
