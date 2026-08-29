import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from '@/layouts/AppShell'
import { useSession } from '@/store/session'
import { Landing } from '@/pages/Landing'
import { Accounts } from '@/pages/Accounts'
import { Dashboard } from '@/pages/Dashboard'
import { MyLots } from '@/pages/MyLots'
import { MandiCompare } from '@/pages/MandiCompare'
import { NearbyTrucks } from '@/pages/NearbyTrucks'
import { Trips } from '@/pages/Trips'
import { OpenLots } from '@/pages/OpenLots'
import { EquipmentSearch, MyMachines } from '@/pages/Equipment'
import { Toaster } from '@/components/Toaster'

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
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/accounts" element={<Accounts />} />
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
          <Route path="nearby" element={<NearbyTrucks />} />
          <Route path="trips" element={<Trips />} />
          <Route path="trips/:tripId" element={<Trips />} />
          <Route path="jobs" element={<OpenLots />} />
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
