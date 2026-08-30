import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from '@/layouts/AppShell'
import { useSession } from '@/store/session'
import { Landing } from '@/pages/Landing'
import { Accounts } from '@/pages/Accounts'
import { Dashboard } from '@/pages/Dashboard'
import { MyLots } from '@/pages/MyLots'
import { MandiCompare } from '@/pages/MandiCompare'
import { Trips } from '@/pages/Trips'
import { Requests } from '@/pages/Requests'
import { Lanes } from '@/pages/Lanes'
import { EquipmentSearch, MyMachines } from '@/pages/Equipment'
import { Toaster } from '@/components/Toaster'
import { PreferencesEffects } from '@/components/Preferences'

// Charts are only ever needed on the platform view, so they load with it.
const Platform = lazy(() => import('@/pages/Platform').then((m) => ({ default: m.Platform })))

function RequireAccount({ children }: { children: React.ReactNode }) {
  const accountId = useSession((s) => s.accountId)
  if (!accountId) return <Navigate to="/accounts" replace />
  return <>{children}</>
}

const loading = <div className="p-8 text-[13px] text-ink-faint">Loading…</div>

export function App() {
  return (
    <>
      <PreferencesEffects />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/accounts" element={<Accounts />} />
        {/* The sign-in screen was renamed; keep the old path working rather than
            bouncing anyone who bookmarked it silently back to the landing page. */}
        <Route path="/signin" element={<Navigate to="/accounts" replace />} />
        <Route
          path="/app"
          element={
            <RequireAccount>
              <AppShell />
            </RequireAccount>
          }
        >
          <Route index element={<Dashboard />} />
          <Route path="lots" element={<MyLots />} />
          <Route path="mandis" element={<MandiCompare />} />
          <Route path="trips" element={<Trips />} />
          <Route path="trips/:tripId" element={<Trips />} />
          <Route path="requests" element={<Requests />} />
          <Route path="lanes" element={<Lanes />} />
          {/* The transporter feed was renamed when quoting was retired
              (docs/adr/0006); keep the old path working. */}
          <Route path="jobs" element={<Navigate to="/app/requests" replace />} />
          <Route path="nearby" element={<Navigate to="/app/trips" replace />} />
          <Route path="equipment" element={<EquipmentSearch />} />
          <Route path="machines" element={<MyMachines />} />
          <Route path="admin" element={<Suspense fallback={loading}>{<Platform />}</Suspense>} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Toaster />
    </>
  )
}
