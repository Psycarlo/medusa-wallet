import { useQuery } from '@tanstack/react-query'

import lnbits from '@/api/lnbits'
import { RECENT_PAYMENTS } from '@/config/payments'
import { createHistoryCursor, fetchHistoryPage, isNews } from '@/utils/history'

import useWallets from './useWallets'

/** Last payments of every wallet, also available offline */
function useRecentPayments() {
  const wallets = useWallets()
  const walletIds = wallets.map(({ id }) => id)

  return useQuery({
    queryKey: ['recentPayments', walletIds],
    queryFn: async () => {
      const { transactions } = await fetchHistoryPage(
        (walletId, offset, limit) =>
          lnbits.getPayments(wallets.find(({ id }) => id === walletId)!.inkey, {
            offset,
            limit,
            status: 'ended'
          }),
        createHistoryCursor(walletIds),
        RECENT_PAYMENTS,
        isNews
      )
      return transactions
    },
    enabled: wallets.length > 0
  })
}

export default useRecentPayments
