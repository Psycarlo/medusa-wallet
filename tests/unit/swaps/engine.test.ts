import { createSwap, type Swap } from '@/machines/swap'
import { createSwapEngine } from '@/swaps/engine'
import type {
  BoardState,
  PayAnswer,
  SwapAccount,
  SwapWallet
} from '@/swaps/types'

/** Cases that are too rare for the simulation. One step at a time */

const NOW = 1_800_000_000_000
const HOUR = 60 * 60 * 1000
const invoice = {
  bolt11: 'lnbc1',
  paymentHash: 'hash',
  expiresAt: NOW + HOUR
}

type World = {
  swap: Swap
  wallet?: Partial<SwapWallet>
  account?: Partial<SwapAccount> | null
}

function createWorld({ swap, wallet, account = null }: World) {
  const world = { swap, time: NOW }
  const engine = createSwapEngine({
    wallet: {
      sync: () => Promise.resolve(),
      getBalance: () => Promise.resolve({ held: 0, renewing: 0 }),
      claim: () => Promise.resolve('waiting'),
      ...wallet
    } as SwapWallet,
    getAccount: () => account as SwapAccount | null,
    load: () => world.swap,
    save: (next) => {
      world.swap = next
    },
    now: () => world.time,
    sleep: () => new Promise(() => {})
  })
  return { world, engine }
}

const swap = createSwap({
  id: 'swap',
  accountId: 'account',
  walletId: 'wallet',
  source: 'wallet',
  target: { type: 'address', address: 'bc1q' },
  sats: 100_000,
  maxFeeRate: 0.02,
  createdAt: NOW,
  heldBefore: 0,
  invoice
})
const paying: Swap = { ...swap, stage: 'paying' }

function getSteps(count: number) {
  return Array.from({ length: count })
}

describe('swap engine', () => {
  describe('without the account of the swap', () => {
    it('should wait for a payment that may still arrive', async () => {
      const { world, engine } = createWorld({ swap: paying })
      world.time = invoice.expiresAt + 10 * HOUR
      await engine.step()
      expect(world.swap.stage).toBe('paying')
    })

    it('should give up when it can not arrive any more', async () => {
      const { world, engine } = createWorld({ swap: paying })
      world.time = invoice.expiresAt + 25 * HOUR
      await engine.step()
      expect(world.swap).toMatchObject({
        stage: 'cancelled',
        failure: 'expired'
      })
    })

    it('should never give up on sats that are arriving', async () => {
      const { world, engine } = createWorld({
        swap: paying,
        wallet: { claim: () => Promise.resolve('claiming') }
      })
      world.time = invoice.expiresAt + 25 * HOUR
      await engine.step()
      expect(world.swap.stage).toBe('claiming')
    })
  })

  describe('when the server refuses to pay', () => {
    const refused: PayAnswer = { type: 'refused', failure: 'balance' }

    async function payTwice(state: 'pending' | 'failed' | null) {
      // The app was closed after the first request, and LNbits says that it
      // does not know it. The second request fails.
      const states = [null, state]
      const { world, engine } = createWorld({
        swap: paying,
        account: {
          pay: () => Promise.resolve(refused),
          getPaymentState: () => Promise.resolve(states.shift() ?? null)
        }
      })
      await engine.step()
      await engine.step()
      return world.swap
    }

    it('should end the swap', async () => {
      const cancelled = { stage: 'cancelled', failure: 'balance' }
      await expect(payTwice(null)).resolves.toMatchObject(cancelled)
      await expect(payTwice('failed')).resolves.toMatchObject(cancelled)
    })

    it('should go on when an earlier request is paying', async () => {
      await expect(payTwice('pending')).resolves.toMatchObject({
        stage: 'paying'
      })
    })
  })

  describe('after the deposit moved', () => {
    const boarding: Swap = {
      ...swap,
      source: 'deposit',
      stage: 'boarding',
      target: { type: 'wallet' },
      invoice: null,
      board: {
        startedAt: NOW,
        total: 100_000,
        sent: { vtxoId: 'vtxo', txid: 'txid', sats: 99_000 }
      }
    }

    async function look(
      held: number,
      looks: number,
      state: BoardState = 'spent'
    ) {
      const { world, engine } = createWorld({
        swap: boarding,
        wallet: {
          getBoardState: () => Promise.resolve(state),
          getBalance: () => Promise.resolve({ held, renewing: 0 })
        }
      })
      for (const _ of getSteps(looks)) {
        if (world.swap.stage !== 'boarding') break
        // oxlint-disable-next-line no-await-in-loop
        await engine.step()
      }
      return world.swap
    }

    it('should go on when another phone with the same phrase moved it', async () => {
      await expect(look(0, 40, 'pending')).resolves.toMatchObject({
        stage: 'boarding'
      })
      await expect(look(99_000, 1, 'pending')).resolves.toMatchObject({
        stage: 'sending',
        funded: 99_000
      })
    })

    it('should send what came out of a board that was spent', async () => {
      await expect(look(98_900, 1)).resolves.toMatchObject({
        stage: 'sending',
        funded: 98_900
      })
    })

    it('should wait a while for sats that are missing', async () => {
      await expect(look(50_000, 10)).resolves.toMatchObject({
        stage: 'boarding'
      })
      await expect(look(50_000, 40)).resolves.toMatchObject({
        stage: 'sending',
        funded: 50_000
      })
    })

    it('should not wait forever for sats that are gone', async () => {
      await expect(look(0, 40)).resolves.toMatchObject({
        stage: 'depositing',
        board: null
      })
    })
  })
})
