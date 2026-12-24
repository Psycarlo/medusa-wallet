import { useInfiniteQuery } from '@tanstack/react-query'

import lnbits from '@/api/lnbits'
import { PAYMENTS_PAGE_SIZE } from '@/config/payments'
import type { HistoryFilters, HistoryPeriod } from '@/types/history'
import {
  createHistoryCursor,
  fetchHistoryPage,
  type HistoryPage,
  isNews,
  joinPages,
  matchesSearch
} from '@/utils/history'

import useWallets from './useWallets'

const DAY = 24 * 60 * 60 * 1000
const PERIOD_DAYS: Record<Exclude<HistoryPeriod, 'all'>, number> = {
  week: 7,
  month: 30,
  year: 365
}

function getPeriodStart(period: HistoryPeriod) {
  return period === 'all' ? undefined : Date.now() - PERIOD_DAYS[period] * DAY
}

function selectTransactions({ pages }: { pages: HistoryPage[] }) {
  return joinPages(pages)
}

/** Every payment, page by page, of one wallet or of all of them */
function useHistory({ search, direction, walletId, period }: HistoryFilters) {
  const wallets = useWallets()
  const walletIds = wallets
    .map(({ id }) => id)
    .filter((id) => walletId === null || id === walletId)

  return useInfiniteQuery({
    queryKey: ['history', { walletIds, search, direction, period }],
    queryFn: ({ pageParam }) => {
      const from = getPeriodStart(period)
      return fetchHistoryPage(
        (id, offset, limit) =>
          lnbits.getPayments(
            wallets.find((wallet) => wallet.id === id)!.inkey,
            {
              offset,
              limit,
              status: 'ended',
              from,
              search: search || undefined,
              direction: direction === 'all' ? undefined : direction
            }
          ),
        pageParam,
        PAYMENTS_PAGE_SIZE,
        (transaction) =>
          isNews(transaction) && matchesSearch(transaction, search)
      )
    },
    initialPageParam: createHistoryCursor(walletIds),
    getNextPageParam: ({ next }) => next,
    select: selectTransactions,
    enabled: walletIds.length > 0,
    // Searches add up: forget them sooner than the rest
    gcTime: 5 * 60 * 1000
  })
}

export default useHistory
