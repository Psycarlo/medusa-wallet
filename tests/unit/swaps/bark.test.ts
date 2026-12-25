import { createSwapWallet, type OpenBark } from '@/swaps/bark'
import { INVOICE } from '@/tests/helpers/fixtures'
import { mockServer } from '@/tests/helpers/server'

jest.mock('@/utils/time', () => ({ wait: () => Promise.resolve() }))
jest.mock('@secondts/bark-react-native', () => ({
  AutoRefreshStrategy: { Delegated: 'delegated' },
  Network: { Bitcoin: 'bitcoin', Signet: 'signet', Regtest: 'regtest' },
  LightningSendStatus_Tags: {
    Paid: 'Paid',
    InProgress: 'InProgress',
    Unknown: 'Unknown'
  },
  VtxoState_Tags: {
    Spendable: 'Spendable',
    Locked: 'Locked',
    Spent: 'Spent'
  }
}))

type Mocks = Record<string, (...args: never[]) => unknown>

/** The swap wallet over an SDK that only has these calls */
function create(wallet: Mocks, onchain: Mocks = {}) {
  return createSwapWallet(() =>
    Promise.resolve({ wallet, onchain } as unknown as OpenBark)
  )
}

function resolve<T>(value: T) {
  return () => Promise.resolve(value)
}

function reject(message: string) {
  return () => Promise.reject(new Error(message))
}

/** Fee of a payment of the server of these tests */
function addFee(sats: number) {
  return sats + 20 + Math.floor((sats * 4) / 1000)
}

const tiers = [{ expiryBlocksThreshold: 0, ppm: 2000n }]
const info = {
  minBoardAmountSats: 50_000n,
  maxVtxoAmountSats: 10_000_000n,
  requiredBoardConfirmations: 6,
  vtxoLifetime: 4320,
  feeSchedule: {
    board: { minFeeSats: 0n, baseFeeSats: 0n, ppm: 0n },
    lightningReceive: { baseFeeSats: 0n, ppm: 4000n },
    lightningSend: { minFeeSats: 0n, baseFeeSats: 20n, ppmExpiryTable: tiers },
    offboard: {
      baseFeeSats: 500n,
      fixedAdditionalVb: 100n,
      ppmExpiryTable: tiers
    }
  }
}

describe('swap wallet made with Bark', () => {
  it('should count the sats that can be sent', async () => {
    const wallet = create({
      balance: resolve({
        spendableSats: 100n,
        needsRefreshSats: 20n,
        pendingInRoundSats: 3n,
        pendingBoardSats: 5000n
      })
    })
    await expect(wallet.getBalance()).resolves.toEqual({
      held: 120,
      renewing: 3
    })
  })

  it('should wait for what the server says', async () => {
    const arkInfo = jest
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockResolvedValue({ ...info, maxVtxoAmountSats: undefined })
    await expect(create({ arkInfo }).getLimits()).resolves.toEqual({
      minBoard: 50_000,
      maxVtxo: 0
    })

    const silent = create({ arkInfo: resolve(undefined) })
    await expect(silent.getLimits()).rejects.toThrow('did not answer')
  })

  it('should read the fees of the server', async () => {
    mockServer(() => ({ body: { '3': 2 } }))
    // 500 + 0.2% of the 100,000,000 sats that are asked for + 134 vB
    const estimateSendOnchainFee = jest
      .fn()
      .mockResolvedValueOnce({ feeSats: 200_902n })
      .mockRejectedValue(new Error('offline'))
    const wallet = create(
      { arkInfo: resolve(info), estimateSendOnchainFee },
      { feeRates: resolve({ fastSatPerKwu: 750n, regularSatPerKwu: 100n }) }
    )
    await expect(wallet.getServer()).resolves.toEqual({
      minBoard: 50_000,
      maxVtxo: 10_000_000,
      boardConfirmations: 6,
      fees: {
        // The highest of the two sources, 750 sat/kWU
        boardFeeRate: 3,
        sendFeeRate: 3,
        boardLifetime: 432,
        receive: { base: 0, ppm: 4000 },
        board: { min: 0, base: 0, ppm: 0 },
        lightningSend: { min: 0, base: 20, tiers: [{ blocks: 0, ppm: 2000 }] },
        onchainSend: {
          base: 500,
          vbytes: 100,
          tiers: [{ blocks: 0, ppm: 2000 }]
        }
      }
    })

    // Without an answer it is the one of the network, never under its minimum
    await expect(wallet.getServer()).resolves.toMatchObject({
      fees: { sendFeeRate: 1 }
    })
  })

  describe('invoice', () => {
    const { bolt11, paymentHash, sats, expiresAt } = INVOICE

    it('should be for the amount that was asked', async () => {
      const wallet = create({
        bolt11Invoice: resolve({ invoice: bolt11, paymentHash })
      })
      await expect(wallet.createInvoice(sats, 1800)).resolves.toEqual({
        bolt11,
        paymentHash,
        expiresAt
      })
      await expect(wallet.createInvoice(sats + 1, 1800)).rejects.toThrow(
        'another amount'
      )
    })

    it('should let the server decide how long it lasts', async () => {
      const bolt11Invoice = jest
        .fn()
        .mockRejectedValueOnce(
          new Error('invoice expiry of 1800s exceeds the maximum')
        )
        .mockResolvedValueOnce({ invoice: bolt11, paymentHash })
      await create({ bolt11Invoice }).createInvoice(sats, 1800)
      expect(bolt11Invoice).toHaveBeenLastCalledWith(
        BigInt(sats),
        undefined,
        undefined,
        undefined
      )
    })

    it('should tell other errors', async () => {
      const wallet = create({ bolt11Invoice: reject('exceeds limit') })
      await expect(wallet.createInvoice(sats, 1800)).rejects.toThrow(
        'exceeds limit'
      )
    })
  })

  describe('claim', () => {
    it.each([
      ['awaiting-payment', 'waiting'],
      ['htlcs-ready', 'claiming'],
      ['settled', 'settled']
    ])('should read %s', async (state, claim) => {
      const wallet = create({ tryClaimLightningReceive: resolve({ state }) })
      await expect(wallet.claim('hash')).resolves.toBe(claim)
    })

    it('should ask for the state when claiming fails', async () => {
      const wallet = create({
        tryClaimLightningReceive: reject('timeout'),
        lightningReceiveState: resolve({ state: 'settled' })
      })
      await expect(wallet.claim('hash')).resolves.toBe('settled')
    })

    it('should not take a lost connection for a lost invoice', async () => {
      const unknown = create({
        tryClaimLightningReceive: reject('no pending lightning receive'),
        lightningReceiveState: reject('no lightning receive with this hash')
      })
      await expect(unknown.claim('hash')).resolves.toBe('unknown')

      const offline = create({
        tryClaimLightningReceive: reject('timeout'),
        lightningReceiveState: reject('timeout')
      })
      await expect(offline.claim('hash')).rejects.toThrow('timeout')
    })
  })

  describe('board', () => {
    const board = { vtxoId: 'vtxo', txid: 'txid', amountSats: 90_000n }

    it('should take everything, up to the maximum', async () => {
      const boardAll = jest.fn(resolve(board))
      const boardAmount = jest.fn(resolve(board))
      const wallet = create({ boardAll, boardAmount })

      await expect(wallet.board(null)).resolves.toEqual({
        vtxoId: 'vtxo',
        txid: 'txid',
        sats: 90_000
      })
      expect(boardAll).toHaveBeenCalledTimes(1)

      await wallet.board(90_000)
      expect(boardAmount).toHaveBeenCalledWith(90_000n, undefined)
      expect(boardAll).toHaveBeenCalledTimes(1)
    })

    it('should take it all when the maximum leaves nothing for the fee', async () => {
      const wallet = create({
        boardAmount: reject('insufficient funds'),
        boardAll: resolve(board)
      })
      await expect(wallet.board(90_000)).resolves.toMatchObject({
        sats: 90_000
      })

      const refused = create({
        boardAmount: reject('insufficient funds'),
        boardAll: reject('too big')
      })
      await expect(refused.board(90_000)).rejects.toThrow('insufficient funds')
    })

    it('should find the one of before a crash', async () => {
      const record = {
        id: 7,
        status: 'pending',
        subsystemName: 'bark.board',
        subsystemKind: 'board',
        metadataJson: '{"txid":"txid"}',
        sentToAddresses: [],
        outputVtxoIds: ['vtxo'],
        createdAt: '2026-01-01T10:00:00Z',
        effectiveBalanceSats: 90_000n
      }
      const since = Date.parse(record.createdAt)
      const wallet = create({
        history: resolve([record]),
        pendingBoards: resolve([])
      })
      await expect(wallet.findBoard(since)).resolves.toEqual({
        vtxoId: 'vtxo',
        txid: 'txid',
        sats: 90_000
      })
      await expect(wallet.findBoard(since + 60_000)).resolves.toBeNull()
    })

    it.each([
      ['Spendable', 'ready'],
      ['Locked', 'pending'],
      ['Spent', 'spent']
    ])('should read the state %s', async (tag, state) => {
      const wallet = create({
        syncPendingBoards: resolve(undefined),
        pendingBoards: resolve([]),
        getVtxoById: resolve({ state: { tag } })
      })
      await expect(wallet.getBoardState('vtxo')).resolves.toBe(state)
    })

    it('should only be missing when the wallet says so', async () => {
      const calls = {
        syncPendingBoards: resolve(undefined),
        pendingBoards: resolve([])
      }
      const missing = create({ ...calls, getVtxoById: reject('not found') })
      await expect(missing.getBoardState('vtxo')).resolves.toBe('missing')
      const broken = create({ ...calls, getVtxoById: reject('disk error') })
      await expect(broken.getBoardState('vtxo')).rejects.toThrow('disk error')
    })
  })

  describe('payouts', () => {
    it.each([0, 1, 50, 9999, 54_321, 1_000_000])(
      'should find the most that can be sent with %i sats',
      async (held) => {
        const wallet = create({
          estimateLightningSendFee: (amount: bigint) => {
            const sats = Number(amount)
            return Promise.resolve({
              feeSats: BigInt(addFee(sats) - sats),
              vtxosSpent: addFee(sats) <= held ? ['vtxo'] : []
            })
          }
        })
        const max = await wallet.getMaxLightningSend(held)
        expect(max > 0 ? addFee(max) : 0).toBeLessThanOrEqual(held)
        expect(addFee(max + 1)).toBeGreaterThan(held)
      }
    )

    it('should ask again about a payment on its way', async () => {
      const checkLightningPayment = jest.fn(
        resolve({ tag: 'Paid', inner: { preimage: 'preimage' } })
      )
      const pending = create({
        lightningSendState: resolve({ tag: 'InProgress' }),
        checkLightningPayment
      })
      await expect(pending.getLightningSend('hash')).resolves.toEqual({
        state: 'paid',
        proof: 'preimage'
      })

      const never = create({
        lightningSendState: resolve({ tag: 'Unknown' }),
        checkLightningPayment
      })
      await expect(never.getLightningSend('hash')).resolves.toEqual({
        state: 'none'
      })
      expect(checkLightningPayment).toHaveBeenCalledTimes(1)
    })

    it('should send a deposit back, without the fee', async () => {
      const send = jest.fn(resolve('txid'))
      const calls = {
        sync: resolve(undefined),
        utxos: resolve(['coin', 'coin']),
        feeRates: resolve({ regularSatPerKwu: 500n }),
        send
      }

      const wallet = create(
        {},
        { ...calls, balance: resolve({ confirmedSats: 10_000n }) }
      )
      await expect(wallet.returnDeposit('bc1q')).resolves.toBe('txid')
      // 170 vB at 2 sat/vB, and a bit of room
      expect(send).toHaveBeenCalledWith('bc1q', 9610n, 2n)

      const small = create(
        {},
        { ...calls, balance: resolve({ confirmedSats: 900n }) }
      )
      await expect(small.returnDeposit('bc1q')).rejects.toThrow('fee')
      expect(send).toHaveBeenCalledTimes(1)
    })
  })
})
