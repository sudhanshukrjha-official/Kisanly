import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Role } from '@/types/domain'

interface SessionState {
  role: Role | null
  signedIn: boolean
  /** The lot the farmer is currently planning, carried between screens. */
  activeLotId: string | null
  signIn: (role: Role) => void
  signOut: () => void
  setActiveLot: (id: string | null) => void
}

/**
 * There is no server to authenticate against (docs/adr/0002), so "signing in"
 * only chooses which of the four dashboards you are looking at. The login
 * screen says as much rather than pretending otherwise.
 */
export const useSession = create<SessionState>()(
  persist(
    (set) => ({
      role: null,
      signedIn: false,
      activeLotId: null,
      signIn: (role) => set({ role, signedIn: true }),
      signOut: () => set({ role: null, signedIn: false, activeLotId: null }),
      setActiveLot: (id) => set({ activeLotId: id }),
    }),
    { name: 'farmapp.session.role' },
  ),
)
