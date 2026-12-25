import type { Transaction } from './transaction'

export type HistoryPeriod = 'all' | 'week' | 'month' | 'year'

export type HistoryFilters = {
  search: string
  direction: Transaction['type'] | 'all'
  /** `null` for every wallet */
  walletId: string | null
  period: HistoryPeriod
}
