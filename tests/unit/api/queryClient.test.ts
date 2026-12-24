import { dehydrate, onlineManager, QueryObserver } from '@tanstack/react-query'

import { ApiError } from '@/api/http'
import {
  forgetPendingPayment,
  isPaymentOnScreen,
  persistOptions,
  queryClient,
  shouldRetry
} from '@/api/queryClient'

describe('query client', () => {
  afterEach(() => {
    onlineManager.setOnline(true)
    queryClient.clear()
  })

  it('should only repeat what can get better', () => {
    expect(shouldRetry(0, new ApiError('network'))).toBe(true)
    expect(shouldRetry(0, new ApiError('server', { httpStatus: 502 }))).toBe(
      true
    )
    expect(shouldRetry(0, new ApiError('server', { httpStatus: 404 }))).toBe(
      false
    )
    expect(shouldRetry(0, new ApiError('unauthorized'))).toBe(false)
    expect(shouldRetry(2, new ApiError('network'))).toBe(false)
  })

  it('should only save what the app needs to open', () => {
    const keys = ['user', 'recentPayments', 'payment', 'payTarget', 'history']
    for (const key of keys) queryClient.setQueryData([key], {})

    const { queries } = dehydrate(queryClient, persistOptions.dehydrateOptions)
    expect(queries.map(({ queryKey }) => queryKey[0])).toEqual([
      'user',
      'recentPayments'
    ])
  })

  it('should not tell twice how a payment ended', () => {
    const key = ['pendingPayments', ['wallet']]
    queryClient.setQueryData(key, [{ id: 'told' }, { id: 'other' }])
    forgetPendingPayment('told')
    expect(queryClient.getQueryData(key)).toEqual([{ id: 'other' }])
  })

  it('should keep the last answer when the server stops answering', async () => {
    queryClient.setQueryData(['user'], 'user')
    await queryClient
      .fetchQuery({
        queryKey: ['user'],
        queryFn: () => Promise.reject(new ApiError('unauthorized')),
        staleTime: 0
      })
      .catch(() => {})
    expect(queryClient.getQueryState(['user'])?.status).toBe('error')

    const { queries } = dehydrate(queryClient, persistOptions.dehydrateOptions)
    expect(queries[0]?.state.data).toBe('user')
  })

  it('should never send a payment later, when the connection is back', async () => {
    onlineManager.setOnline(false)
    const pay = jest.fn(() => Promise.reject(new ApiError('network')))
    const payment = queryClient
      .getMutationCache()
      .build(queryClient, { mutationFn: pay })

    await expect(payment.execute(undefined)).rejects.toThrow('network')
    onlineManager.setOnline(true)
    await queryClient.resumePausedMutations()
    expect(pay).toHaveBeenCalledTimes(1)
  })

  it('should know which payment a screen follows', () => {
    expect(isPaymentOnScreen('hash')).toBe(false)
    const close = new QueryObserver(queryClient, {
      queryKey: ['payment', 'hash'],
      queryFn: () => 'pending'
    }).subscribe(() => {})
    expect(isPaymentOnScreen('hash')).toBe(true)
    close()
    expect(isPaymentOnScreen('hash')).toBe(false)
  })

  it('should not save the payments, that have the keys of the wallets', () => {
    queryClient
      .getMutationCache()
      .build(queryClient, { mutationFn: () => new Promise(() => {}) })
      .execute(undefined)
    const { mutations } = dehydrate(
      queryClient,
      persistOptions.dehydrateOptions
    )
    expect(mutations).toEqual([])
  })
})
