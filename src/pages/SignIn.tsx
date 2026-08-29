import { useNavigate } from 'react-router-dom'
import { BarChart3, Boxes, Sprout, Truck } from 'lucide-react'
import { Card, Provenance } from '@/components/ui'
import { useSession } from '@/store/session'
import { YOU } from '@/data/seed'
import type { Role } from '@/types/domain'

const ROLES: { role: Role; label: string; who: string; icon: typeof Sprout }[] = [
  { role: 'farmer', label: 'Farmer', who: `${YOU.name}, Niphad — 2.5 acres of onion`, icon: Sprout },
  { role: 'transporter', label: 'Transporter', who: 'Jobs board and optimised routes', icon: Truck },
  { role: 'owner', label: 'Equipment owner', who: 'Listings, bookings and nearby demand', icon: Boxes },
  { role: 'admin', label: 'Administrator', who: 'Platform activity across the district', icon: BarChart3 },
]

export function SignIn() {
  const navigate = useNavigate()
  const signIn = useSession((s) => s.signIn)

  function enter(role: Role) {
    signIn(role)
    navigate('/app')
  }

  return (
    <div className="flex min-h-dvh items-center justify-center px-5 py-12">
      <div className="w-full max-w-lg">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-forest">
            <Sprout size={16} className="text-white" />
          </div>
          <span className="text-[15px] font-semibold tracking-tight">FarmApp</span>
        </div>

        <h1 className="mt-6 text-[26px] leading-tight font-semibold tracking-tight">
          Choose a role to explore
        </h1>
        <p className="mt-2 text-[14px] leading-relaxed text-ink-soft">
          The same district, the same lots and the same machines, seen from four sides. Start as the
          farmer — the transporter and owner views show the other end of what you book.
        </p>

        <Card className="mt-6 overflow-hidden">
          <ul className="divide-y divide-line">
            {ROLES.map(({ role, label, who, icon: Icon }) => (
              <li key={role}>
                <button
                  onClick={() => enter(role)}
                  className="flex w-full items-center gap-3.5 px-5 py-4 text-left transition-colors hover:bg-leaf-soft/50"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-leaf-soft">
                    <Icon size={17} className="text-forest" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14.5px] font-medium text-ink">{label}</span>
                    <span className="block truncate text-[12.5px] text-ink-soft">{who}</span>
                  </span>
                  <span className="text-[12.5px] font-medium text-leaf">Enter</span>
                </button>
              </li>
            ))}
          </ul>
        </Card>

        <Provenance className="mt-4">
          No account and no password: this build has no server to authenticate against, so choosing a
          role only chooses which dashboard you see. Everything you create is stored in this browser.
        </Provenance>
      </div>
    </div>
  )
}
