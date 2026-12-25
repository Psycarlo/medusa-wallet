import {
  getBoardFee,
  getMaxSwap,
  getMinDeposit,
  getMissingDeposit,
  isUnderMinBoard,
  parseReceiveLimit
} from '@/swaps/limits'

/** Of the mainnet server */
const MIN_BOARD = 50_000

describe('swap limits', () => {
  it('should leave room for the miners over the minimum of the server', () => {
    expect(getMinDeposit(MIN_BOARD, null)).toBe(51_000)
    expect(getMinDeposit(MIN_BOARD, 1)).toBe(51_000)
    expect(getMinDeposit(MIN_BOARD, 50)).toBe(73_100)
  })

  it.each([0.5, 1, 3, 10, 80, 500])(
    'should ask for a deposit that the server takes, at %f sat/vB',
    (feeRate) => {
      const deposit = getMinDeposit(MIN_BOARD, feeRate)
      // In three pieces, and after the fee went up to twice as much
      expect(deposit - getBoardFee(feeRate * 2, 3)).toBeGreaterThanOrEqual(
        MIN_BOARD
      )

      const arrived = 30_000
      const missing = getMissingDeposit(arrived, MIN_BOARD, feeRate)
      expect(
        arrived + missing - getBoardFee(feeRate, 2)
      ).toBeGreaterThanOrEqual(MIN_BOARD)
    }
  )

  it('should ask for more when the server refused it for a few sats', () => {
    expect(getMissingDeposit(50_100, MIN_BOARD, 1)).toBe(1000)
  })

  it('should use the smallest maximum that is known', () => {
    expect(getMaxSwap(10_000_000, null)).toBe(10_000_000)
    expect(getMaxSwap(10_000_000, 2_750_000)).toBe(2_750_000)
    expect(getMaxSwap(0, 2_750_000)).toBe(2_750_000)
    expect(getMaxSwap(0, null)).toBeNull()
  })

  it.each([
    ['lightning receive amount exceeds limit of 0.10000000 BTC', 10_000_000],
    [
      'rpc error: Requested amount exceeds lightning receive limit of 0.02750000 BTC',
      2_750_000
    ],
    ['connection refused', null],
    ['lightning receive limit of 0 BTC', null]
  ])('should read the limit in: %s', (message, sats) => {
    expect(parseReceiveLimit(message)).toBe(sats)
  })

  it('should know when a deposit is too small', () => {
    expect(
      isUnderMinBoard(
        'board amount of 0.00049879 BTC is less than minimum board amount required by server (0.00050000 BTC)'
      )
    ).toBe(true)
    expect(isUnderMinBoard('insufficient funds')).toBe(false)
  })
})
