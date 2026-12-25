import {
  getReceiveRequest,
  initialReceiveState,
  type ReceiveEvent,
  receiveReducer,
  type ReceiveState
} from '@/machines/receive'

function run(events: ReceiveEvent[], state = initialReceiveState) {
  return events.reduce(receiveReducer, state)
}

const invoice = { bolt11: 'lnbc1a', paymentHash: 'a', expiresAt: 1000 }
const newerInvoice = { bolt11: 'lnbc1b', paymentHash: 'b', expiresAt: 2000 }

const withInvoice: ReceiveState = {
  amount: 500,
  comment: 'coffee',
  invoice,
  received: null
}
const cleared = { ...initialReceiveState }

describe('receive machine', () => {
  describe('receiveReducer', () => {
    it('should show the invoice created for the amount', () => {
      const state = run([
        { type: 'AMOUNT_SET', amount: 500, comment: 'coffee' },
        { type: 'INVOICE_CREATED', invoice, amount: 500, comment: 'coffee' }
      ])
      expect(state).toEqual(withInvoice)
    })

    it('should drop the invoice when it asks for something else', () => {
      const state = run(
        [{ type: 'AMOUNT_SET', amount: 900, comment: '' }],
        withInvoice
      )
      expect(state).toEqual({ ...cleared, amount: 900 })
    })

    it.each<[string, ReceiveEvent]>([
      ['cleared', { type: 'AMOUNT_CLEARED' }],
      ['changed', { type: 'AMOUNT_SET', amount: 900, comment: 'coffee' }],
      ['described', { type: 'AMOUNT_SET', amount: 500, comment: 'tea' }]
    ])('should ignore an invoice that arrives late: %s', (_, event) => {
      const state = run([
        { type: 'AMOUNT_SET', amount: 500, comment: 'coffee' },
        event,
        { type: 'INVOICE_CREATED', invoice, amount: 500, comment: 'coffee' }
      ])
      expect(state.invoice).toBeNull()
    })

    it.each<ReceiveEvent>([
      { type: 'AMOUNT_CLEARED' },
      { type: 'INVOICE_FAILED' },
      { type: 'EXPIRED', bolt11: invoice.bolt11 }
    ])('should start again after %j', (event) => {
      expect(run([event], withInvoice)).toEqual(cleared)
    })

    it('should celebrate the payment until the user goes on', () => {
      const paid = run([{ type: 'PAID', bolt11: invoice.bolt11 }], withInvoice)
      expect(getReceiveRequest(paid, true)).toEqual({ type: 'paid', sats: 500 })

      expect(run([{ type: 'AMOUNT_SET', amount: 1, comment: '' }], paid)).toBe(
        paid
      )
      expect(run([{ type: 'RESTART' }], paid)).toEqual(cleared)
    })

    it('should celebrate what arrives at the address', () => {
      const paid = run([{ type: 'RECEIVED', sats: 2100 }])
      expect(getReceiveRequest(paid, true)).toEqual({
        type: 'paid',
        sats: 2100
      })
      // The first one stays until the user goes on
      expect(run([{ type: 'RECEIVED', sats: 1 }], paid)).toBe(paid)
    })

    it('should go on waiting for its invoice when something else arrives', () => {
      expect(run([{ type: 'RECEIVED', sats: 1 }], withInvoice)).toBe(
        withInvoice
      )
    })

    it('should not let an old invoice touch the current one', () => {
      const state: ReceiveState = { ...withInvoice, invoice: newerInvoice }
      const { bolt11 } = invoice
      expect(run([{ type: 'PAID', bolt11 }], state)).toBe(state)
      expect(run([{ type: 'EXPIRED', bolt11 }], state)).toBe(state)
    })

    it('should not ask for nothing', () => {
      const event: ReceiveEvent = { type: 'AMOUNT_SET', amount: 0, comment: '' }
      expect(run([event])).toBe(initialReceiveState)
      expect(run([{ type: 'RESTART' }], withInvoice)).toBe(withInvoice)
    })
  })

  describe('getReceiveRequest', () => {
    it('should show the address of the wallet that has one', () => {
      expect(getReceiveRequest(initialReceiveState, true).type).toBe('address')
      expect(getReceiveRequest(initialReceiveState, false).type).toBe('empty')
    })

    it('should show the invoice over the address', () => {
      const request = { type: 'invoice', ...invoice }
      expect(getReceiveRequest(withInvoice, true)).toEqual(request)
      expect(getReceiveRequest(withInvoice, false)).toEqual(request)
    })

    it('should not show the address while an invoice is created', () => {
      const waiting = { ...withInvoice, invoice: null }
      expect(getReceiveRequest(waiting, true).type).toBe('empty')
    })
  })
})
