import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  BarChart3,
  Boxes,
  LayoutDashboard,
  LogOut,
  Menu,
  Navigation,
  Sprout,
  Store,
  Tractor,
  Truck,
  X,
} from 'lucide-react'
import { useSession } from '@/store/session'
import { useAccount } from '@/hooks/useAccount'
import { PRICE_SOURCE } from '@/data/prices'
import { cn, initials } from '@/lib/utils'
import type { Role } from '@/types/domain'

interface NavItem {
  to: string
  label: string
  icon: typeof LayoutDashboard
  roles: Role[]
}

const NAV: NavItem[] = [
  { to: '/app', label: 'Dashboard', icon: LayoutDashboard, roles: ['farmer', 'transporter', 'owner', 'admin'] },
  { to: '/app/lots', label: 'My Lots', icon: Sprout, roles: ['farmer'] },
  { to: '/app/mandis', label: 'Compare Mandis', icon: Store, roles: ['farmer'] },
  { to: '/app/nearby', label: 'Trucks Near Me', icon: Navigation, roles: ['farmer'] },
  { to: '/app/equipment', label: 'Equipment', icon: Tractor, roles: ['farmer'] },
  { to: '/app/jobs', label: 'Open Lots', icon: Truck, roles: ['transporter'] },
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
  const { account } = useAccount()
  const signOut = useSession((s) => s.signOut)
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)

  const items = NAV.filter((n) => (account ? n.roles.includes(account.role) : false))

  return (
    <div className="min-h-dvh lg:flex">
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-canvas/90 px-4 py-3 backdrop-blur lg:hidden">
        <Brand />
        <button
          onClick={() => setOpen((v) => !v)}
          className="rounded-lg p-2 text-ink-soft hover:bg-black/5"
          aria-label="Menu"
        >
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </header>

      {open ? (
        <nav className="fade-up border-b border-line bg-surface px-3 py-3 lg:hidden">
          <NavList items={items} onNavigate={() => setOpen(false)} />
        </nav>
      ) : null}

      <aside className="sticky top-0 hidden h-dvh w-[248px] shrink-0 flex-col border-r border-line bg-surface px-3 py-5 lg:flex">
        <div className="px-2">
          <Brand />
        </div>

        <div className="mt-6 flex-1">
          <NavList items={items} />
        </div>

        <div className="border-t border-line px-2 pt-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-forest text-[11px] font-semibold text-white">
              {account ? initials(account.name) : '—'}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-medium text-ink">{account?.name ?? '—'}</div>
              <div className="text-[11.5px] text-ink-faint">
                {account ? `${ROLE_LABEL[account.role]} · ${account.place.name}` : ''}
              </div>
            </div>
            <button
              onClick={() => {
                signOut()
                navigate('/accounts')
              }}
              title="Switch account"
              className="rounded-md p-1.5 text-ink-faint hover:bg-black/5 hover:text-ink"
            >
              <LogOut size={15} />
            </button>
          </div>
          <p className="mt-3 text-[10.5px] leading-relaxed text-ink-faint">
            Prices: Agmarknet {PRICE_SOURCE.arrivalDate}
          </p>
        </div>
      </aside>

      <main className="min-w-0 flex-1 pb-16">
        <Outlet />
      </main>
    </div>
  )
}

function Brand() {
  return (
    <div className="flex items-center gap-2">
      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-forest">
        <Sprout size={16} className="text-white" />
      </div>
      <span className="text-[15px] font-semibold tracking-tight text-ink">FarmApp</span>
    </div>
  )
}

function NavList({ items, onNavigate }: { items: NavItem[]; onNavigate?: () => void }) {
  return (
    <ul className="space-y-0.5">
      {items.map(({ to, label, icon: Icon }) => (
        <li key={to}>
          <NavLink
            to={to}
            end={to === '/app'}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13.5px] font-medium transition-colors',
                isActive ? 'bg-leaf-soft text-forest' : 'text-ink-soft hover:bg-black/[0.035] hover:text-ink',
              )
            }
          >
            <Icon size={16.5} strokeWidth={2} />
            {label}
          </NavLink>
        </li>
      ))}
    </ul>
  )
}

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
    <div className="flex flex-wrap items-end justify-between gap-4 px-5 pt-6 pb-5 sm:px-8">
      <div>
        <h1 className="text-[26px] leading-tight font-semibold tracking-tight text-ink">{title}</h1>
        {subtitle ? <p className="mt-1 max-w-2xl text-[14px] text-ink-soft">{subtitle}</p> : null}
      </div>
      {action}
    </div>
  )
}
