import { useQuery, useQueryClient } from '@tanstack/react-query'

import lnbits from '@/api/lnbits'
import type { Transaction } from '@/types/transaction'
import type { HistoryPage } from '@/utils/history'

import useWallets from './useWallets'

type TransactionId = Pick<Transaction, 'id' | 'type' | 'walletId'>

/** One payment. Starts with what the lists already know about it */
function useTransaction({ id, type, walletId }: TransactionId) {
  const queryClient = useQueryClient()
  const wallet = useWallets().find((item) => item.id === walletId)

  function findInLists() {
    const lists = [
      ...queryClient
        .getQueriesData<Transaction[]>({ queryKey: ['recentPayments'] })
        .map(([, transactions]) => transactions ?? []),
      ...queryClient
        .getQueriesData<{ pages: HistoryPage[] }>({ queryKey: ['history'] })
        .map(
          ([, data]) =>
            data?.pages.flatMap(({ transactions }) => transactions) ?? []
        )
    ]
    return lists
      .flat()
      .find(
        (item) =>
          item.id === id && item.type === type && item.walletId === walletId
      )
  }

  // The id of the wallet is enough, and its key is a secret
  // oxlint-disable-next-line @tanstack/query/exhaustive-deps
  return useQuery({
    queryKey: ['transaction', { id, type, walletId }],
    queryFn: () => lnbits.getPayment(id, wallet!.inkey),
    enabled: !!wallet,
    initialData: findInLists,
    // Settled payments never change
    staleTime: ({ state }) =>
      state.data && state.data.state !== 'pending' ? Infinity : 0
  })
}

export default useTransaction
