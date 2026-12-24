import {
  canCancel,
  canRedirect,
  createSwap,
  getSwapFees,
  getSwapSats,
  isDepositEnough,
  isFinished,
  type Swap,
  type SwapEvent,
  swapReducer,
  type SwapSource
} from '@/machines/swap'

const NOW = 1000
const invoice = { bolt11: 'lnbc1', paymentHash: 'hash', expiresAt: 5000 }
const sent = { vtxoId: 'vtxo', txid: 'txid', sats: 99_800 }

const SEND: SwapEvent = {
  type: 'SEND_STARTED',
  held: 99_000,
  sats: 98_500,
  fee: 500,
  at: NOW
}
const SENT: SwapEvent = { type: 'SENT', proof: 'proof', at: NOW }
const FEE_PROBLEM: SwapEvent = {
  type: 'PROBLEM_FOUND',
  problem: { type: 'fee', fee: 5000, sats: 100_000 }
}

function create(source: SwapSource) {
  return createSwap({
    id: 'swap',
    accountId: 'account',
    walletId: 'wallet',
    source,
    target:
      source === 'deposit'
        ? { type: 'wallet' }
        : { type: 'address', address: 'bc1q' },
    sats: 100_000,
    maxFeeRate: 0.01,
    createdAt: 0,
    heldBefore: source === 'phone' ? 100_000 : 0
  })
}

function run(swap: Swap, ...events: SwapEvent[]) {
  return events.reduce(swapReducer, swap)
}

const sending = run(create('phone'), SEND)
const boarded = run(
  create('deposit'),
  { type: 'BOARD_STARTED', total: 100_000, at: NOW },
  { type: 'BOARDED', sent }
)

describe('swap machine', () => {
  it('should go from a wallet to an address', () => {
    const stages = []
    let swap = create('wallet')
    for (const event of [
      { type: 'PAY_STARTED' },
      { type: 'CLAIM_STARTED' },
      { type: 'FUNDED', sats: 99_000 },
      SEND,
      SENT
    ] as SwapEvent[]) {
      stages.push(swap.stage)
      swap = swapReducer(swap, event)
    }

    expect(stages).toEqual([
      'created',
      'paying',
      'claiming',
      'sending',
      'sending'
    ])
    expect(swap).toMatchObject({
      stage: 'done',
      finishedAt: NOW,
      payout: { sats: 98_500, fee: 500, proof: 'proof' }
    })
    expect(isFinished(swap)).toBe(true)
  })

  it('should go from a deposit to a wallet', () => {
    expect(create('deposit').stage).toBe('depositing')
    expect(boarded.stage).toBe('boarding')
    const funded = run(boarded, { type: 'FUNDED', sats: 99_800 })
    expect(funded.stage).toBe('sending')
  })

  it('should wait for the deposit again when it was lost', () => {
    expect(run(boarded, { type: 'BOARD_LOST' })).toMatchObject({
      stage: 'depositing',
      board: null
    })
  })

  it('should say why nothing was swapped', () => {
    const swap = run(
      create('wallet'),
      { type: 'PAY_STARTED' },
      { type: 'NOT_PAID', failure: 'noRoute', at: NOW }
    )
    expect(swap).toMatchObject({ stage: 'cancelled', failure: 'noRoute' })
  })

  describe('while the sats may be moving', () => {
    it('should not send again', () => {
      expect(run(sending, SEND)).toBe(sending)
    })

    it('should not let the user change anything', () => {
      expect(canCancel(sending)).toBe(false)
      expect(canRedirect(sending)).toBe(false)
      const events: SwapEvent[] = [
        { type: 'CANCELLED', at: NOW },
        {
          type: 'REDIRECTED',
          target: { type: 'wallet' },
          accountId: 'other account',
          walletId: 'other'
        },
        { type: 'INVOICE_CREATED', invoice, sats: 1 },
        FEE_PROBLEM
      ]
      for (const event of events) expect(run(sending, event)).toBe(sending)
    })

    it('should always have the invoice of a payment to the wallet', () => {
      const funded = run(boarded, { type: 'FUNDED', sats: 99_800 })
      expect(run(funded, SEND)).toBe(funded)
    })

    it('should not cancel a deposit that is being boarded', () => {
      const boarding = run(create('deposit'), {
        type: 'BOARD_STARTED',
        total: 100_000,
        at: NOW
      })
      expect(canCancel(boarding)).toBe(false)
      expect(run(boarding, { type: 'CANCELLED', at: NOW })).toBe(boarding)
    })
  })

  describe('problems', () => {
    const stuck = run(create('phone'), FEE_PROBLEM)

    it('should wait for the user', () => {
      expect(run(stuck, SEND)).toBe(stuck)
    })

    it('should not ask twice about the fee that was accepted', () => {
      const swap = run(stuck, { type: 'RETRIED' })
      expect(swap.problem).toBeNull()
      expect(swap.maxFeeRate).toBeCloseTo(0.06)
      expect(run(swap, SEND).payout?.startedAt).toBe(NOW)
    })

    it('should send to another place, forgetting the old invoice', () => {
      const swap = run(
        create('phone'),
        { type: 'INVOICE_CREATED', invoice, sats: 500 },
        { type: 'PROBLEM_FOUND', problem: { type: 'notSent' } },
        {
          type: 'REDIRECTED',
          target: { type: 'wallet' },
          accountId: 'other account',
          walletId: 'other'
        }
      )
      expect(swap).toMatchObject({
        stage: 'sending',
        target: { type: 'wallet' },
        accountId: 'other account',
        walletId: 'other',
        payout: null,
        problem: null
      })
    })

    it('should leave the sats on the phone', () => {
      expect(run(stuck, { type: 'CANCELLED', at: NOW })).toMatchObject({
        stage: 'cancelled',
        problem: null
      })
    })

    it('should count the attempts in a row', () => {
      const failed = run(sending, { type: 'SEND_FAILED' })
      expect(failed).toMatchObject({
        failedSends: 1,
        payout: { startedAt: null }
      })
      expect(run(failed, SEND, { type: 'SEND_FAILED' }).failedSends).toBe(2)
      expect(canRedirect(failed)).toBe(true)
    })
  })

  it('should not move after the end', () => {
    const done = run(sending, SENT)
    const events: SwapEvent[] = [
      { type: 'PAY_STARTED' },
      { type: 'FUNDED', sats: 1 },
      { type: 'CANCELLED', at: NOW },
      { type: 'RETRIED' },
      SEND,
      SENT
    ]
    for (const event of events) expect(run(done, event)).toBe(done)
  })

  it('should not save a deposit that did not change', () => {
    const deposit = { confirmed: 0, pending: 60_000, missing: 0 }
    const swap = run(create('deposit'), { type: 'DEPOSIT_SEEN', deposit })
    expect(run(swap, { type: 'DEPOSIT_SEEN', deposit: { ...deposit } })).toBe(
      swap
    )
  })

  it('should say that a deposit is enough only after some of it arrived', () => {
    const swap = create('deposit')
    const see = (confirmed: number, pending: number, missing: number) =>
      run(swap, {
        type: 'DEPOSIT_SEEN',
        deposit: { confirmed, pending, missing }
      })
    expect(isDepositEnough(swap)).toBe(false)
    expect(isDepositEnough(see(0, 0, 0))).toBe(false)
    expect(isDepositEnough(see(0, 40_000, 11_000))).toBe(false)
    expect(isDepositEnough(see(40_000, 11_000, 0))).toBe(true)
  })

  it('should show the sats that were deposited, not the ones asked for', () => {
    expect(getSwapSats(create('deposit'))).toBe(100_000)
    const less = run(
      create('deposit'),
      { type: 'BOARD_STARTED', total: 51_000, at: NOW },
      { type: 'BOARDED', sent: { ...sent, sats: 50_700 } }
    )
    expect(getSwapSats(less)).toBe(51_000)
    expect(getSwapSats(run(less, { type: 'FUNDED', sats: 50_700 }))).toBe(
      51_000
    )
    expect(getSwapSats(run(sending, SENT))).toBe(98_500)
  })

  describe('getSwapFees', () => {
    it('should add what was lost on the way in and out', () => {
      const swap = run(
        create('wallet'),
        { type: 'PAY_STARTED' },
        { type: 'FUNDED', sats: 99_000 },
        SEND
      )
      // 1,000 of the server when they arrived, 500 of the payout
      expect(getSwapFees(swap)).toBe(1500)
    })

    it('should add the fee of the miners of a deposit', () => {
      const swap = run(
        boarded,
        { type: 'FUNDED', sats: 99_800 },
        { type: 'INVOICE_CREATED', invoice, sats: 98_500 },
        { ...SEND, held: 99_800 }
      )
      expect(getSwapFees(swap)).toBe(700)
    })
  })
})
