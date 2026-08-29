import { useLiveAsync } from './useAsync'
import { useSession } from '@/store/session'
import { accountService } from '@/services/accounts'

/** The account currently acting, or null when signed out. */
export function useAccount() {
  const accountId = useSession((s) => s.accountId)
  const { data, loading } = useLiveAsync(
    () => (accountId ? accountService.get(accountId) : Promise.resolve(null)),
    [accountId],
  )
  return { account: data, loading }
}
