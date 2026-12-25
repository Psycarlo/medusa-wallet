import { useQuery } from '@tanstack/react-query'

import lnbits from '@/api/lnbits'
import { isSignedIn } from '@/machines/session'
import { useAuthStore } from '@/store/auth'

/** Account and wallets, with their balances */
function useUser() {
  const signedIn = useAuthStore((state) => isSignedIn(state.status))

  return useQuery({
    queryKey: ['user'],
    queryFn: () => lnbits.getUser(),
    enabled: signedIn
  })
}

export default useUser
