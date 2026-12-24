import { QueryClient } from '@tanstack/react-query'
import type { PersistQueryClientOptions } from '@tanstack/react-query-persist-client'

import { queryPersister } from '@/storage/query'
import type { Transaction } from '@/types/transaction'

import { ApiError } from './http'

const MAX_RETRIES = 2
const ONE_DAY = 24 * 60 * 60 * 1000

/** Queries worth keeping for the next time the app opens */
const PERSISTED_QUERIES = new Set<unknown>([
  'user',
  'paylink',
  'rate',
  'recentPayments',
  // To tell how they ended, also after opening the app again
  'pendingPayments'
])

/** Only failed connections and broken servers get better by asking again */
function shouldRetry(failureCount: number, error: Error) {
  if (failureCount >= MAX_RETRIES) return false
  if (!(error instanceof ApiError)) return true
  return error.code === 'network' || (error.httpStatus ?? 0) >= 500
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // Queries that leave the memory also leave the disk
      gcTime: ONE_DAY,
      retry: shouldRetry,
      // Without a connection they fail. The default waits for it in silence
      networkMode: 'always',
      refetchOnReconnect: true
    },
    // The default would send a payment when the connection comes back, long
    // after the user gave up on it
    mutations: { networkMode: 'always' }
  }
})

const persistOptions: Omit<PersistQueryClientOptions, 'queryClient'> = {
  persister: queryPersister,
  maxAge: 30 * ONE_DAY,
  // Change it when the saved data changes its shape
  buster: '1',
  dehydrateOptions: {
    // The last good answer stays when the server stops answering
    shouldDehydrateQuery: ({ queryKey, state }) =>
      state.data !== undefined && PERSISTED_QUERIES.has(queryKey[0]),
    // They have the keys of the wallets, and nothing sends them later
    shouldDehydrateMutation: () => false
  }
}

/** Everything that changes when a payment is made */
const PAYMENT_QUERIES = [
  'user',
  'recentPayments',
  'pendingPayments',
  'history',
  'swapBalance'
]

async function refreshPayments() {
  await Promise.all(
    PAYMENT_QUERIES.map((key) =>
      queryClient.invalidateQueries({ queryKey: [key] })
    )
  )
}

/** A screen follows this payment, and has its own way to say how it ends */
function isPaymentOnScreen(paymentHash: string) {
  const query = queryClient
    .getQueryCache()
    .find({ queryKey: ['payment', paymentHash] })
  return !!query && query.getObserversCount() > 0
}

/** The user already knows how it ended, so the pending ones don't tell it */
function forgetPendingPayment(paymentHash: string) {
  queryClient.setQueriesData<Transaction[]>(
    { queryKey: ['pendingPayments'] },
    (payments) => payments?.filter(({ id }) => id !== paymentHash)
  )
}

export {
  forgetPendingPayment,
  isPaymentOnScreen,
  persistOptions,
  queryClient,
  refreshPayments,
  shouldRetry
}
