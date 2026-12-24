import { createSwap, type Swap, type SwapSource } from '@/machines/swap'
import {
  getCancelReason,
  getReturnDeadline,
  getSwapStatus,
  getSwapSteps,
  getSwapTitle
} from '@/utils/swap'

function create(source: SwapSource, changes: Partial<Swap> = {}): Swap {
  return {
    ...createSwap({
      id: 'swap',
      accountId: 'account',
      walletId: 'wallet',
      source,
      target:
        source === 'deposit'
          ? { type: 'wallet' }
          : { type: 'address', address: 'bc1q' },
      sats: 1000,
      maxFeeRate: 0.01,
      createdAt: 0,
      heldBefore: 0
    }),
    ...changes
  }
}

describe('swap utils', () => {
  it('should show each step of a swap', () => {
    expect(getSwapSteps(create('wallet'))).toEqual({
      steps: ['swap.steps.pay', 'swap.steps.claim', 'swap.steps.sendToAddress'],
      current: 0
    })
    expect(getSwapSteps(create('wallet', { stage: 'sending' })).current).toBe(2)
    expect(getSwapSteps(create('deposit', { stage: 'boarding' }))).toEqual({
      steps: [
        'swap.steps.deposit',
        'swap.steps.confirm',
        'swap.steps.sendToWallet'
      ],
      current: 1
    })
    expect(getSwapSteps(create('phone')).steps).toHaveLength(1)
  })

  it('should have something to say about every stage', () => {
    expect(getSwapStatus(create('wallet', { stage: 'claiming' }))).toBe(
      'swap.steps.claim'
    )
    expect(getSwapStatus(create('wallet', { stage: 'done' }))).toBe(
      'swap.status.done'
    )
    expect(getSwapStatus(create('wallet', { stage: 'cancelled' }))).toBe(
      'swap.status.cancelled'
    )
    expect(
      getSwapStatus(
        create('wallet', { stage: 'sending', problem: { type: 'notSent' } })
      )
    ).toBe('swap.status.problem')
  })

  it('should stop asking for a deposit that arrived', () => {
    const deposit = { confirmed: 0, pending: 60_000, missing: 0 }
    expect(getSwapStatus(create('deposit'))).toBe('swap.steps.deposit')
    expect(getSwapStatus(create('deposit', { deposit }))).toBe(
      'swap.steps.confirm'
    )
  })

  it('should say why it did not happen', () => {
    expect(getCancelReason(create('wallet', { failure: 'balance' }))).toBe(
      'swap.failures.balance'
    )
    expect(getCancelReason(create('deposit'))).toBe(
      'swap.failures.cancelledDeposit'
    )
    expect(getCancelReason(create('wallet', { funded: 900 }))).toBe(
      'swap.failures.kept'
    )
  })

  it('should not forget the bitcoin that arrived before cancelling', () => {
    const deposit = { confirmed: 0, pending: 30_000, missing: 21_000 }
    expect(getCancelReason(create('deposit', { deposit }))).toBe(
      'swap.failures.arrived'
    )
  })

  it('should ask to come back a day before the sats can be lost', () => {
    const HOUR = 60 * 60 * 1000
    const board = { startedAt: 1000, total: 60_000, sent: null }
    expect(getReturnDeadline(create('deposit'))).toBeNull()
    // Three days on mainnet
    expect(getReturnDeadline(create('deposit', { board }))).toBe(
      1000 + 48 * HOUR
    )
  })

  it('should be named after where the sats go', () => {
    expect(getSwapTitle(create('wallet'))).toBe('swap.toOnchain')
    expect(getSwapTitle(create('deposit'))).toBe('swap.toLightning')
  })
})
