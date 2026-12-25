import { PAYLINK_DESCRIPTION } from '@/config/paylink'
import parse from '@/utils/parse'

const payment = {
  status: 'success',
  amount: -1500,
  fee: -21,
  time: '2025-01-09T18:07:10.123456+00:00',
  bolt11: 'lnbc1',
  payment_hash: 'hash',
  wallet_id: 'wallet'
}

describe('parse utils', () => {
  describe('toTransaction', () => {
    it('should read a payment that went out', () => {
      expect(parse.toTransaction(payment)).toEqual({
        id: 'hash',
        type: 'out',
        state: 'success',
        sats: 1.5,
        fee: 0.021,
        note: undefined,
        timestamp: 1_736_446_030_123,
        walletId: 'wallet',
        bolt11: 'lnbc1',
        preimage: undefined
      })
    })

    it('should read a payment that came in', () => {
      expect(
        parse.toTransaction({ ...payment, amount: 1000, memo: ' Coffee ' })
      ).toMatchObject({ type: 'in', sats: 1, note: 'Coffee' })
      expect(parse.toTransaction({ ...payment, memo: ' ' }).note).toBe(
        undefined
      )
    })

    it('should not show the text that all payments to an address have', () => {
      const memo = PAYLINK_DESCRIPTION
      const read = (extra: { comment?: string }) =>
        parse.toTransaction({ ...payment, memo, extra }).note
      expect(read({})).toBeUndefined()
      expect(read({ comment: 'For the coffee' })).toBe('For the coffee')
    })

    it('should prefer what the sender wrote', () => {
      const memo = 'Payment to jellyfish'
      const read = (extra: { comment?: string } | null) =>
        parse.toTransaction({ ...payment, memo, extra }).note
      expect(read({ comment: 'For the coffee' })).toBe('For the coffee')
      expect(read({ comment: ' ' })).toBe(memo)
      expect(read({})).toBe(memo)
      expect(read(null)).toBe(memo)
    })

    it.each([
      [{ tag: 'message', message: 'Code 42' }, { message: 'Code 42' }],
      [
        { description: 'Ticket', url: 'https://example.com' },
        { message: 'Ticket', url: 'https://example.com' }
      ],
      // Nothing else is a page to open
      [
        { description: 'Ticket', url: 'javascript:alert(1)' },
        { message: 'Ticket' }
      ],
      [{ message: '' }, undefined],
      [null, undefined]
    ])('should read the message of the recipient: %j', (action, expected) => {
      const { successAction } = parse.toTransaction({
        ...payment,
        extra: { success_action: action }
      })
      expect(successAction).toEqual(expected)
    })

    it('should take times without a zone as UTC', () => {
      const time = '2025-01-09T18:07:10'
      expect(parse.toTransaction({ ...payment, time }).timestamp).toBe(
        1_736_446_030_000
      )
    })
  })

  it('should not call a payment failed unless the server does', () => {
    expect(parse.toPaymentState('success')).toBe('success')
    expect(parse.toPaymentState('failed')).toBe('failed')
    expect(parse.toPaymentState('new state')).toBe('pending')
    expect(parse.toPaymentState(null)).toBe('pending')
  })

  it('should keep the fraction of a sat of the balance', () => {
    const wallet = {
      id: 'wallet',
      name: 'Savings',
      adminkey: 'adminkey',
      inkey: 'inkey',
      balance_msat: 1_234_567,
      created_at: '2025-01-09T18:07:10Z'
    }
    expect(parse.toWallet(wallet)).toMatchObject({
      balance: 1234.567,
      createdAt: 1_736_446_030_000,
      color: undefined
    })
    expect(parse.toWallet({ ...wallet, extra: { color: 'vine' } }).color).toBe(
      'vine'
    )
  })

  it('should only have prices that make sense', () => {
    expect(
      parse.toFiatPrices({ USD: 90_000.5, EUR: 0, XXX: 3, JPY: 14_000_000 })
    ).toEqual({ usd: 90_000.5, jpy: 14_000_000 })
  })
})
