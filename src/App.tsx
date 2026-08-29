import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from '@/layouts/AppShell'
import { useSession } from '@/store/session'
import { Landing } from '@/pages/Landing'
import { SignIn } from '@/pages/SignIn'
import { Dashboard } from '@/pages/Dashboard'
import { FarmPlanPage } from '@/pages/FarmPlan'
import { PlanTransport } from '@/pages/PlanTransport'
import { MyLots } from '@/pages/MyLots'
import { Tracking } from '@/pages/Tracking'
import { EquipmentMarketplace } from '@/pages/EquipmentMarketplace'
import { EquipmentDetail } from '@/pages/EquipmentDetail'
import { TransporterBoard } from '@/pages/TransporterBoard'
import { OwnerDashboard } from '@/pages/OwnerDashboard'

// Charts are only ever needed on the platform view, so they load with it.
const AdminDashboard = lazy(() =>
  import('@/pages/AdminDashboard').then((m) => ({ default: m.AdminDashboard })),
)
import { Toaster } from '@/components/Toaster'

function RequireSession({ children }: { children: React.ReactNode }) {
  const signedIn = useSession((s) => s.signedIn)
  if (!signedIn) return <Navigate to="/signin" replace />
  return <>{children}</>
}

export function App() {
  const role = useSession((s) => s.role)

  return (
    <>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/signin" element={<SignIn />} />
        <Route
          path="/app"
          element={
            <RequireSession>
              <AppShell />
            </RequireSession>
          }
        >
          <Route index element={<HomeForRole role={role} />} />
          <Route path="plan" element={<FarmPlanPage />} />
          <Route path="transport" element={<PlanTransport />} />
          <Route path="lots" element={<MyLots />} />
          <Route path="tracking" element={<Tracking />} />
          <Route path="tracking/:tripId" element={<Tracking />} />
          <Route path="equipment" element={<EquipmentMarketplace />} />
          <Route path="equipment/:listingId" element={<EquipmentDetail />} />
          <Route path="transporter" element={<TransporterBoard />} />
          <Route path="owner" element={<OwnerDashboard />} />
          <Route
            path="admin"
            element={
              <Suspense fallback={<div className="p-8 text-[13px] text-ink-faint">Loading…</div>}>
                <AdminDashboard />
              </Suspense>
            }
          />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Toaster />
    </>
  )
}

function HomeForRole({ role }: { role: string | null }) {
  if (role === 'transporter') return <TransporterBoard />
  if (role === 'owner') return <OwnerDashboard />
  if (role === 'admin')
    return (
      <Suspense fallback={<div className="p-8 text-[13px] text-ink-faint">Loading…</div>}>
        <AdminDashboard />
      </Suspense>
    )
  return <Dashboard />
}
