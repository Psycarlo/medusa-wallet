import type { PersistedClient } from '@tanstack/react-query-persist-client'

import { mmkvStorage } from '@/storage/mmkv'
import { queryPersister } from '@/storage/query'

const KEY = 'medusa-query-cache'
const HOUR = 60 * 60 * 1000

function createClient(queries: Record<string, number>) {
  return {
    timestamp: 0,
    buster: '1',
    clientState: {
      mutations: [],
      queries: Object.entries(queries).map(([key, dataUpdatedAt]) => ({
        queryKey: [key],
        state: { dataUpdatedAt }
      }))
    }
  } as unknown as PersistedClient
}

async function restoreKeys() {
  const client = await queryPersister.restoreClient()
  return client?.clientState.queries.map(({ queryKey }) => queryKey[0])
}

describe('query storage', () => {
  beforeEach(() => jest.useFakeTimers())
  afterEach(async () => {
    await queryPersister.removeClient()
    jest.useRealTimers()
  })

  it('should write once per second, the last one', async () => {
    const write = jest.spyOn(mmkvStorage, 'setItem')
    queryPersister.persistClient(createClient({ user: 1 }))
    queryPersister.persistClient(createClient({ user: 1, paylink: 1 }))
    expect(write).not.toHaveBeenCalled()

    jest.advanceTimersByTime(1000)
    expect(write).toHaveBeenCalledTimes(1)
    await expect(restoreKeys()).resolves.toEqual(['user', 'paylink'])
  })

  it('should not use rates from another day', async () => {
    const now = Date.now()
    queryPersister.persistClient(
      createClient({ user: now - 48 * HOUR, rate: now - 25 * HOUR })
    )
    jest.advanceTimersByTime(1000)
    await expect(restoreKeys()).resolves.toEqual(['user'])

    queryPersister.persistClient(createClient({ rate: now - 23 * HOUR }))
    jest.advanceTimersByTime(1000)
    await expect(restoreKeys()).resolves.toEqual(['rate'])
  })

  it('should not write after signing out', async () => {
    queryPersister.persistClient(createClient({ user: 1 }))
    await queryPersister.removeClient()
    jest.advanceTimersByTime(5000)
    expect(mmkvStorage.getItem(KEY)).toBeNull()
  })

  it('should open without a broken cache', async () => {
    mmkvStorage.setItem(KEY, '{"clientState":')
    await expect(restoreKeys()).resolves.toBeUndefined()
  })
})
