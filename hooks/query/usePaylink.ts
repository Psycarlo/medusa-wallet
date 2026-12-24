import { useQuery } from '@tanstack/react-query'

import lnbits from '@/api/lnbits'

import useWallets from './useWallets'

/** Lightning address of the account. Belongs to the default wallet */
function usePaylink() {
  const defaultWallet = useWallets().at(0)

  // The id of the wallet is enough, and its key is a secret
  // oxlint-disable-next-line @tanstack/query/exhaustive-deps
  return useQuery({
    queryKey: ['paylink', defaultWallet?.id],
    queryFn: () => lnbits.getPaylink(defaultWallet!.inkey),
    enabled: !!defaultWallet,
    staleTime: 60 * 60 * 1000
  })
}

export default usePaylink
