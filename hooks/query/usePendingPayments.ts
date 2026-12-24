import { useQuery, useQueryClient } from '@tanstack/react-query'

import { getPendingPayments } from '@/api/pay'
import { isPaymentOnScreen, refreshPayments } from '@/api/queryClient'
import useFailureNotice from '@/hooks/useFailureNotice'
import type { Transaction } from '@/types/transaction'

import useWallets from './useWallets'

const REFRESH_INTERVAL = 15_000
const NO_PAYMENTS: Transaction[] = []

/**
 * Sent payments that are still on their way. Received ones are not here: they
 * are only invoices that nobody paid yet.
 */
function usePendingPayments() {
  const queryClient = useQueryClient()
  const wallets = useWallets()
  const showFailure = useFailureNotice()

  const queryKey = ['pendingPayments', wallets.map(({ id }) => id)]

  // oxlint-disable-next-line @tanstack/query/exhaustive-deps -- the notice does not change the answer
  const { data } = useQuery({
    queryKey,
    queryFn: async () => {
      const before = queryClient.getQueryData<Transaction[]>(queryKey) ?? []
      const answers = await Promise.all(
        wallets.map(({ id, inkey }) =>
          getPendingPayments(
            inkey,
            before.filter(({ walletId }) => walletId === id)
          )
        )
      )

      const ended = answers.flatMap((answer) => answer.ended)
      for (const { id, state, sats } of ended)
        if (state === 'failed' && !isPaymentOnScreen(id)) showFailure(sats)
      // The balance and the lists don't know yet
      if (ended.length > 0) refreshPayments()

      return answers
        .flatMap(({ pending }) => pending)
        .sort((a, b) => b.timestamp - a.timestamp)
    },
    enabled: wallets.length > 0,
    refetchInterval: ({ state }) =>
      state.data?.length ? REFRESH_INTERVAL : false
  })

  return data ?? NO_PAYMENTS
}

export default usePendingPayments
