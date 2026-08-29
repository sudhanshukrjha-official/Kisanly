import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface SessionState {
  /** Which account on this device is currently signed in. */
  accountId: string | null
  signIn: (accountId: string) => void
  signOut: () => void
}

/**
 * There is no server to authenticate against (docs/adr/0002, docs/adr/0005), so
 * signing in means choosing which registered account you are acting as. Every
 * account on the device shares one world, which is what lets a farmer's lot
 * reach a transporter and a booked truck reach the farmer down the road.
 */
export const useSession = create<SessionState>()(
  persist(
    (set) => ({
      accountId: null,
      signIn: (accountId) => set({ accountId }),
      signOut: () => set({ accountId: null }),
    }),
    { name: 'farmapp.session.v2' },
  ),
)
