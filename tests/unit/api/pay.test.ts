import { getPendingPayments, payInvoice } from '@/api/pay'
import { createTransaction, createWallet } from '@/tests/helpers/fixtures'
import { loseConnection, mockServer } from '@/tests/helpers/server'

jest.mock('@/utils/time', () => ({ wait: () => Promise.resolve() }))

const wallet = createWallet()

type Server = Parameters<typeof mockServer>[0]

/**
 * `onPay` answers the payment and `onCheck` the questions about it. Before
 * the payment, the server does not know it.
 */
function mockPayment(onPay: Server, onCheck: Server = loseConnection) {
  let isSent = false
  return mockServer((request) => {
    if (request.method !== 'POST')
      return isSent ? onCheck(request) : { status: 404 }
    isSent = true
    return onPay(request)
  })
}

function paid(status: string) {
  return {
    body: {
      status,
      amount: -1000,
      fee: 0,
      time: '2026-01-01T00:00:00Z',
      bolt11: 'lnbc1',
      payment_hash: 'hash',
      wallet_id: 'wallet'
    }
  }
}

describe('payInvoice', () => {
  it.each(['success', 'pending'])('should resolve with %s', async (status) => {
    const requests = mockPayment(() => paid(status))
    await expect(payInvoice('lnbc1', 'hash', wallet)).resolves.toBe(status)
    expect(requests.map(({ method }) => method)).toEqual(['GET', 'POST'])
  })

  it('should not send anything without a connection', async () => {
    const requests = mockServer(loseConnection)
    await expect(payInvoice('lnbc1', 'hash', wallet)).rejects.toMatchObject({
      code: 'network'
    })
    expect(requests.map(({ method }) => method)).toEqual(['GET'])
  })

  it('should not send an invoice that was paid before', async () => {
    const requests = mockServer(() => ({ body: { paid: true } }))
    await expect(payInvoice('lnbc1', 'hash', wallet)).rejects.toThrow(
      'already paid'
    )
    expect(requests.map(({ method }) => method)).toEqual(['GET'])
  })

  it('should pay an invoice of the same wallet', async () => {
    mockServer(({ method }) =>
      method === 'POST'
        ? paid('success')
        : { body: { paid: false, status: 'pending' } }
    )
    await expect(payInvoice('lnbc1', 'hash', wallet)).resolves.toBe('success')
  })

  it('should fail when the server refuses', async () => {
    const requests = mockPayment(() => ({
      status: 520,
      body: { detail: 'Insufficient balance.', status: 'failed' }
    }))
    await expect(payInvoice('lnbc1', 'hash', wallet)).rejects.toThrow(
      'Insufficient balance.'
    )
    expect(requests.filter(({ method }) => method === 'POST')).toHaveLength(1)
  })

  it('should not take a no for a failure while the invoice is being paid', async () => {
    // LNbits looks at the balance before it looks for an earlier request
    mockPayment(
      () => ({
        status: 520,
        body: { detail: 'Insufficient balance.', status: 'failed' }
      }),
      () => ({ body: { paid: false, status: 'pending' } })
    )
    await expect(payInvoice('lnbc1', 'hash', wallet)).resolves.toBe('pending')
  })

  it('should fail when the payment failed', async () => {
    mockPayment(() => paid('failed'))
    await expect(payInvoice('lnbc1', 'hash', wallet)).rejects.toMatchObject({
      paymentStatus: 'failed'
    })
  })

  it('should never call it a failure while nobody knows', async () => {
    mockPayment(loseConnection, loseConnection)
    await expect(payInvoice('lnbc1', 'hash', wallet)).resolves.toBe('pending')
  })

  it('should ask how it ended when the connection was lost', async () => {
    mockPayment(loseConnection, () => ({ body: { paid: true } }))
    await expect(payInvoice('lnbc1', 'hash', wallet)).resolves.toBe('success')

    mockPayment(loseConnection, () => ({
      body: { paid: false, status: 'failed' }
    }))
    await expect(payInvoice('lnbc1', 'hash', wallet)).rejects.toThrow('network')
  })

  it('should follow a payment the server is not sure about', async () => {
    mockPayment(
      () => ({ status: 520, body: { detail: 'Timeout', status: 'pending' } }),
      () => ({ body: { paid: false, status: 'pending' } })
    )
    await expect(payInvoice('lnbc1', 'hash', wallet)).resolves.toBe('pending')
  })

  it('should wait for a request that may still get to the server', async () => {
    const requests = mockPayment(loseConnection, () => ({ status: 404 }))
    await expect(payInvoice('lnbc1', 'hash', wallet)).resolves.toBe('pending')
    // It can take a moment to be there
    expect(requests).toHaveLength(5)
  })

  it('should fail when the server broke before paying', async () => {
    mockPayment(
      () => ({ status: 500, body: { detail: 'Internal error' } }),
      () => ({ status: 404 })
    )
    await expect(payInvoice('lnbc1', 'hash', wallet)).rejects.toThrow(
      'Internal error'
    )
  })

  it('should send the payment only once', async () => {
    const requests = mockPayment(loseConnection, () => ({ status: 404 }))
    await payInvoice('lnbc1', 'hash', wallet).catch(() => {})
    expect(requests.filter(({ method }) => method === 'POST')).toHaveLength(1)
  })
})

/** One pending payment, and what the server says about it */
function mockPending(state: { paid: boolean; status?: string } | null) {
  return mockServer(({ url }) => {
    if (!url.pathname.endsWith('/hash'))
      return { body: { data: [paid('pending').body], total: 1 } }
    return state ? { body: state } : loseConnection()
  })
}

describe('getPendingPayments', () => {
  it('should ask how each one is going', async () => {
    const requests = mockPending({ paid: false, status: 'pending' })
    const { pending, ended } = await getPendingPayments('inkey', [])
    expect(pending.map(({ id }) => id)).toEqual(['hash'])
    expect(ended).toEqual([])
    expect(requests).toHaveLength(2)
  })

  it('should notice the ones that ended', async () => {
    mockPending({ paid: true })
    await expect(getPendingPayments('inkey', [])).resolves.toMatchObject({
      pending: [],
      ended: [{ id: 'hash', state: 'success' }]
    })
  })

  it.each([
    [{ body: { paid: false, status: 'failed' } }, 'failed'],
    // Old servers delete them
    [{ status: 404 }, 'failed'],
    [{ body: { paid: true } }, 'success']
  ])(
    'should tell how one ended after it left the list',
    async (body, state) => {
      mockServer(({ url }) =>
        url.pathname.endsWith('/gone') ? body : { body: { data: [], total: 0 } }
      )
      await expect(
        getPendingPayments('inkey', [createTransaction({ id: 'gone' })])
      ).resolves.toMatchObject({ pending: [], ended: [{ id: 'gone', state }] })
    }
  )

  it('should keep one that left the list while nobody says how it ended', async () => {
    mockServer(({ url }) =>
      url.pathname.endsWith('/gone')
        ? loseConnection()
        : { body: { data: [], total: 0 } }
    )
    const before = [createTransaction({ id: 'gone', state: 'pending' })]
    await expect(getPendingPayments('inkey', before)).resolves.toEqual({
      pending: before,
      ended: []
    })
  })

  it('should not hide a payment when the server does not answer', async () => {
    mockPending(null)
    const { pending } = await getPendingPayments('inkey', [])
    expect(pending).toHaveLength(1)
  })
})
