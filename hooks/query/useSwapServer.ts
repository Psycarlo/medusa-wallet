import { useQuery } from '@tanstack/react-query'

import useAccountId from '@/hooks/useAccountId'
import { getSwapServer } from '@/swaps'

/** Fees change with the network, so a quote on the screen follows them */
const QUOTE_INTERVAL = 60_000

/** Limits and fees of the swap server. Creates the swap wallet the first time */
function useSwapServer() {
  const accountId = useAccountId()

  return useQuery({
    queryKey: ['swapServer', accountId],
    queryFn: () => getSwapServer(accountId!),
    enabled: accountId !== null,
    refetchInterval: QUOTE_INTERVAL
  })
}

export default useSwapServer
