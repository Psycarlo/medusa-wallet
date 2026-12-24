import {
  findSwapAmount,
  getSendFeeRate,
  getSwapQuote,
  getSwapRange,
  type SwapFees
} from '@/swaps/quote'

const TIERS = [
  { blocks: 0, ppm: 2000 },
  { blocks: 288, ppm: 4000 },
  { blocks: 1008, ppm: 5000 }
]

/** Close to the ones of the mainnet server */
const fees: SwapFees = {
  boardFeeRate: 2,
  sendFeeRate: 1,
  boardLifetime: 432,
  receive: { base: 0, ppm: 4000 },
  board: { min: 0, base: 0, ppm: 0 },
  lightningSend: { min: 0, base: 20, tiers: TIERS },
  onchainSend: { base: 500, vbytes: 100, tiers: TIERS }
}
const limits = { minBoard: 50_000, maxVtxo: 10_000_000 }

function getArrival(sats: number) {
  const swap = { source: 'wallet', target: 'address', held: 0, fees } as const
  return getSwapQuote({ ...swap, sats }).arrives
}

describe('swap quote', () => {
  it('should add every fee of a swap to an address', () => {
    const quote = getSwapQuote({
      source: 'wallet',
      target: 'address',
      sats: 100_000,
      held: 0,
      fees
    })

    // 400 to receive, then 500 + 0.5% of 99,600 + 134 vB
    expect(quote).toMatchObject({
      lightningFee: 1000,
      serverFee: 400 + 500 + 498,
      minerFee: 134,
      arrives: 100_000 - 400 - 500 - 498 - 134
    })
    expect(quote.fee).toBe(
      quote.lightningFee + quote.serverFee + quote.minerFee
    )
    expect(quote.feeRate).toBeCloseTo(0.0254)
  })

  it('should add every fee of a swap to a wallet', () => {
    const quote = getSwapQuote({
      source: 'deposit',
      target: 'wallet',
      sats: 100_000,
      held: 0,
      fees
    })
    // A deposit lasts 432 blocks, so it pays less than new sats
    const boarded = 100_000 - 2 * 115
    const payout = 20 + Math.ceil(boarded * 0.004)
    expect(quote).toMatchObject({
      lightningFee: 0,
      serverFee: payout,
      minerFee: 230,
      arrives: boarded - payout
    })
  })

  it('should send what was on the phone together with the swap', () => {
    const input = {
      source: 'wallet',
      target: 'address',
      sats: 100_000,
      fees
    } as const
    const alone = getSwapQuote({ ...input, held: 0 })
    const together = getSwapQuote({ ...input, held: 10_000 })
    expect(together.arrives).toBe(alone.arrives + 10_000 - 50)
  })

  it('should not promise anything when the fees take it all', () => {
    const quote = getSwapQuote({
      source: 'wallet',
      target: 'address',
      sats: 300,
      held: 0,
      fees
    })
    expect(quote.arrives).toBe(0)
  })

  it('should find the fee rate that the server uses', () => {
    // Answers of captaind 0.9.3 on regtest, for 10,000,000 and 100,000 sats
    const onchainSend = {
      base: 0,
      vbytes: 380,
      tiers: [
        { blocks: 0, ppm: 2000 },
        { blocks: 2016, ppm: 5000 }
      ]
    }
    expect(getSendFeeRate(50_828, 10_000_000, onchainSend)).toBe(2)
    expect(getSendFeeRate(1328, 100_000, onchainSend)).toBe(2)
    expect(getSendFeeRate(500, 100_000, onchainSend)).toBeNull()
  })

  it('should let the fee of the payout move, but not a lot', () => {
    const { maxFeeRate, arrives } = getSwapQuote({
      source: 'phone',
      target: 'address',
      sats: 50_000,
      held: 50_000,
      fees
    })
    const share = (50_000 - arrives) / 50_000
    expect(maxFeeRate).toBeCloseTo(share * 2)
  })

  it.each([1000, 54_321, 1_000_000, 9_000_000])(
    'should find what to swap for %i sats to arrive',
    (target) => {
      const sats = findSwapAmount(target, getArrival)
      expect(getArrival(sats)).toBeGreaterThanOrEqual(target)
      // One of the smallest: the fees are rounded up
      expect(getArrival(sats - 3)).toBeLessThan(target)
    }
  )

  describe('getSwapRange', () => {
    const input = { held: 0, fees, limits, maxReceive: null }

    it('should leave enough in the wallet to pay the fee', () => {
      const { min, max } = getSwapRange({
        ...input,
        source: 'wallet',
        target: 'address',
        balance: 200_000
      })
      const smallest = getSwapQuote({
        source: 'wallet',
        target: 'address',
        sats: min,
        held: 0,
        fees
      })
      expect(smallest.arrives).toBeGreaterThanOrEqual(1000)
      expect(max + Math.ceil(max / 100)).toBeLessThanOrEqual(200_000)
      expect(max).toBeGreaterThan(198_000)
    })

    it('should follow the limits of the server', () => {
      const wallet = {
        ...input,
        source: 'wallet',
        target: 'address',
        balance: 100_000_000
      } as const
      expect(getSwapRange(wallet).max).toBe(10_000_000)
      expect(getSwapRange({ ...wallet, maxReceive: 2_750_000 }).max).toBe(
        2_750_000
      )
      expect(
        getSwapRange({
          ...input,
          source: 'deposit',
          target: 'wallet',
          balance: 0
        })
      ).toEqual({ min: 51_000, max: 10_000_000 })
    })

    it('should have nothing to choose without enough balance', () => {
      const { min, max } = getSwapRange({
        ...input,
        source: 'wallet',
        target: 'address',
        balance: 1000
      })
      expect(max).toBeLessThan(min)
    })
  })
})
