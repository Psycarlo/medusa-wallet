import type {
  PersistedClient,
  Persister
} from '@tanstack/react-query-persist-client'

import { mmkvStorage } from './mmkv'

const QUERY_CACHE_KEY = 'medusa-query-cache'
const WRITE_INTERVAL = 1000
/** Fiat values from older rates would be wrong enough to mislead */
const MAX_RATE_AGE = 24 * 60 * 60 * 1000

let pending: PersistedClient | null = null
let timer: ReturnType<typeof setTimeout> | null = null

function write() {
  timer = null
  if (!pending) return
  mmkvStorage.setItem(QUERY_CACHE_KEY, JSON.stringify(pending))
  pending = null
}

function withoutOldRates(client: PersistedClient): PersistedClient {
  const queries = client.clientState.queries
    .filter(
      ({ queryKey, state }) =>
        queryKey[0] !== 'rate' ||
        Date.now() - state.dataUpdatedAt < MAX_RATE_AGE
    )
    // The error of the last time says nothing about this one
    .map((query) => ({
      ...query,
      state: { ...query.state, status: 'success' as const, error: null }
    }))
  return { ...client, clientState: { ...client.clientState, queries } }
}

/**
 * Keeps the last answers of the server in the encrypted storage, so the app
 * opens with the last balances and works offline. Every change of the cache
 * asks for a write: only the last one of each second is done.
 */
const queryPersister: Persister = {
  persistClient: (client) => {
    pending = client
    timer ??= setTimeout(write, WRITE_INTERVAL)
  },
  restoreClient: () => {
    const value = mmkvStorage.getItem(QUERY_CACHE_KEY)
    if (typeof value !== 'string') return undefined
    try {
      return withoutOldRates(JSON.parse(value) as PersistedClient)
    } catch {
      return undefined
    }
  },
  removeClient: () => {
    pending = null
    if (timer) clearTimeout(timer)
    timer = null
    mmkvStorage.removeItem(QUERY_CACHE_KEY)
  }
}

export { queryPersister }
