import { useQuery } from '@tanstack/react-query'

import lnbits from '@/api/lnbits'
import { PAYMENT_POLL_INTERVAL } from '@/config/payments'

/**
 * Follows a payment until it is settled. Sockets write its state here as soon
 * as they know it (see `usePaymentUpdates`), asking is only the fallback.
 * `null` means the server never heard of the payment.
 */
function usePaymentState(paymentHash: string | undefined, key = '') {
  // The hash is enough, and a key is a secret
  // oxlint-disable-next-line @tanstack/query/exhaustive-deps
  const { data, dataUpdatedAt, failureCount } = useQuery({
    queryKey: ['payment', paymentHash],
    queryFn: () => lnbits.getPaymentState(paymentHash!, key),
    enabled: !!paymentHash && !!key,
    staleTime: 0,
    refetchInterval: ({ state }) =>
      state.data === 'success' || state.data === 'failed'
        ? false
        : PAYMENT_POLL_INTERVAL
  })

  return {
    state: data,
    checkedAt: dataUpdatedAt,
    /** The last time that it was asked, there was no answer */
    isUnreachable: failureCount > 0
  }
}

export default usePaymentState
