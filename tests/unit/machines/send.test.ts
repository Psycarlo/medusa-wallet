import {
  createSendState,
  readPaymentState,
  type SendEvent,
  sendReducer,
  type SendState
} from '@/machines/send'

const AMOUNT: SendEvent = { type: 'AMOUNT_SET', sats: 500, comment: 'Hi' }

function run(state: SendState, ...events: SendEvent[]) {
  return events.reduce(sendReducer, state)
}

describe('send machine', () => {
  it('should ask for the amount when the payer decides it', () => {
    const state = run(createSendState(null), AMOUNT)
    expect(state).toEqual({
      phase: 'review',
      sats: 500,
      comment: 'Hi',
      fixedAmount: false
    })
    expect(run(state, { type: 'EDIT_AMOUNT' }).phase).toBe('amount')
  })

  it('should go to the review when the recipient decided it', () => {
    const state = createSendState(250)
    expect(state).toMatchObject({ phase: 'review', sats: 250 })
    expect(run(state, { type: 'EDIT_AMOUNT' })).toBe(state)
    expect(run(state, AMOUNT)).toBe(state)
  })

  it('should not review an amount of nothing', () => {
    const state = createSendState(null)
    expect(run(state, { ...AMOUNT, sats: 0 })).toBe(state)
  })

  it('should pay once', () => {
    const paying = run(createSendState(250), { type: 'PAY' })
    expect(paying.phase).toBe('paying')
    for (const type of ['PAY', 'EDIT_AMOUNT', 'RETRY'] as const)
      expect(run(paying, { type })).toBe(paying)
  })

  it('should only try again after a sure failure', () => {
    const pending = run(
      createSendState(250),
      { type: 'PAY' },
      { type: 'UNCONFIRMED' }
    )
    expect(pending.phase).toBe('pending')
    expect(run(pending, { type: 'RETRY' })).toBe(pending)
    expect(run(pending, { type: 'PAY' })).toBe(pending)

    const failed = run(pending, { type: 'FAILED' })
    expect(failed.phase).toBe('failed')
    expect(run(failed, { type: 'RETRY' }).phase).toBe('review')
  })

  it('should end when it is paid', () => {
    const paid = run(
      createSendState(250),
      { type: 'PAY' },
      { type: 'UNCONFIRMED' },
      { type: 'PAID' }
    )
    expect(paid.phase).toBe('paid')
    for (const type of ['PAY', 'FAILED', 'RETRY', 'UNCONFIRMED'] as const)
      expect(run(paid, { type })).toBe(paid)
  })

  it('should only take a payment for failed when the server is sure', () => {
    const soon = 5000
    const late = 100_000
    expect(readPaymentState('success', soon, 0)).toEqual({ type: 'PAID' })
    expect(readPaymentState('failed', soon, 0)).toEqual({ type: 'FAILED' })
    // It may still be on its way to the server
    expect(readPaymentState(null, soon, 0)).toBeNull()
    expect(readPaymentState(null, late, 0)).toEqual({ type: 'FAILED' })
    // The server knows it, or did not answer: it can take hours
    expect(readPaymentState('pending', late, 0)).toBeNull()
    expect(readPaymentState(undefined, late, 0)).toBeNull()
  })
})
