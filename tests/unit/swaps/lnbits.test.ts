import { createSwapAccount } from '@/swaps/lnbits'
import { createWallet, INVOICE } from '@/tests/helpers/fixtures'
import { loseConnection, mockServer } from '@/tests/helpers/server'

const account = createSwapAccount(createWallet())
const invoice = {
  bolt11: INVOICE.bolt11,
  paymentHash: INVOICE.paymentHash,
  expiresAt: INVOICE.expiresAt
}

function createAnswer(changes: object = {}) {
  return {
    status: 'success',
    amount: -INVOICE.sats * 1000,
    fee: 0,
    time: '2026-01-01T00:00:00Z',
    bolt11: INVOICE.bolt11,
    payment_hash: INVOICE.paymentHash,
    wallet_id: 'wallet',
    ...changes
  }
}

describe('swap account', () => {
  describe('pay', () => {
    it.each(['success', 'pending'])('should accept a %s', async (status) => {
      const requests = mockServer(() => ({ body: createAnswer({ status }) }))
      await expect(account.pay(invoice)).resolves.toEqual({ type: 'accepted' })
      expect(requests[0].headers['x-api-key']).toBe('adminkey')
      expect(requests[0].body).toMatchObject({
        extra: { comment: 'Swap to on-chain' }
      })
    })

    it.each([
      ['Insufficient balance.', 'balance'],
      ['You must reserve at least (10  sat) to cover', 'balance'],
      ['Payment failed: no_route', 'refused'],
      ['Payment failed: unable to find a path', 'noRoute'],
      ['Internal invoice already paid.', 'refused']
    ])('should know that nothing was paid: %s', async (detail, failure) => {
      mockServer(() => ({ status: 520, body: { detail, status: 'failed' } }))
      await expect(account.pay(invoice)).resolves.toEqual({
        type: 'refused',
        failure
      })
    })

    it('should not trust an answer that says nothing', async () => {
      mockServer(loseConnection)
      await expect(account.pay(invoice)).resolves.toEqual({ type: 'unknown' })
      mockServer(() => ({ status: 504 }))
      await expect(account.pay(invoice)).resolves.toEqual({ type: 'unknown' })
      mockServer(() => ({
        status: 520,
        body: { detail: 'Timeout', status: 'pending' }
      }))
      await expect(account.pay(invoice)).resolves.toEqual({ type: 'unknown' })
    })
  })

  describe('createInvoice', () => {
    it('should give the invoice for the exact amount', async () => {
      mockServer(() => ({ body: createAnswer() }))
      await expect(account.createInvoice(INVOICE.sats)).resolves.toEqual(
        invoice
      )
    })

    it('should not use an invoice for something else', async () => {
      mockServer(() => ({ body: createAnswer() }))
      await expect(account.createInvoice(INVOICE.sats - 1)).resolves.toBeNull()
      mockServer(() => ({ body: createAnswer({ payment_hash: 'other' }) }))
      await expect(account.createInvoice(INVOICE.sats)).resolves.toBeNull()
    })

    it('should tell a no from a lost connection', async () => {
      mockServer(() => ({ status: 400, body: { detail: 'Too much' } }))
      await expect(account.createInvoice(1)).resolves.toBeNull()
      mockServer(loseConnection)
      await expect(account.createInvoice(1)).rejects.toThrow('network')
    })
  })
})
