import { onlineManager } from '@tanstack/react-query'

import { ApiError } from '@/api/http'
import { getAddressErrorKey, getErrorKey } from '@/utils/errors'

describe('getErrorKey', () => {
  it.each([
    ['Invalid credentials.', 'errors.credentials'],
    ['Username already exists.', 'errors.usernameTaken'],
    ['Insufficient balance.', 'errors.balance'],
    ['You must reserve at least (10  sat)', 'errors.balance'],
    ['Internal invoice already paid.', 'errors.alreadyPaid'],
    ['Invoice expired', 'errors.invoiceExpired'],
    [
      'Payment is failed node, retrying is not possible.',
      'errors.invoiceFailed'
    ],
    ['Payment already exists', 'errors.invoiceFailed'],
    ['Payment failed: FAILURE_REASON_NO_ROUTE no route', 'errors.noRoute']
  ])('should explain: %s', (detail, key) => {
    expect(getErrorKey(new ApiError('server', { detail }))).toBe(key)
  })

  it('should explain errors without a known reason', () => {
    expect(getErrorKey(new ApiError('network'))).toBe('errors.network')
    expect(getErrorKey(new ApiError('unauthorized'))).toBe(
      'errors.unauthorized'
    )
    expect(getErrorKey(new ApiError('server', { detail: 'Oops' }))).toBe(
      'errors.server'
    )
    expect(getErrorKey(new Error('Oops'))).toBe('errors.unknown')
    expect(getErrorKey(undefined)).toBe('errors.unknown')
  })
})

describe('getAddressErrorKey', () => {
  afterEach(() => onlineManager.setOnline(true))

  it('should suspect of an address that its server does not know', () => {
    const errors = [
      new ApiError('server', { httpStatus: 404 }),
      new ApiError('invalid', { httpStatus: 200, detail: 'User not found' })
    ]
    for (const error of errors)
      expect(getAddressErrorKey(error)).toBe('errors.addressNotFound')
  })

  it('should only suspect of the server with a connection', () => {
    const error = new ApiError('network')
    expect(getAddressErrorKey(error)).toBe('errors.addressNotAnswering')
    onlineManager.setOnline(false)
    expect(getAddressErrorKey(error)).toBeNull()
  })

  it('should not blame the address for a broken server', () => {
    expect(
      getAddressErrorKey(new ApiError('server', { httpStatus: 502 }))
    ).toBeNull()
    expect(getAddressErrorKey(new Error('Oops'))).toBeNull()
  })
})
