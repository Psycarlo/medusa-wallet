import {
  getDecimalPlaces,
  getPercentageChange,
  parseSats
} from '@/utils/number'

describe('number utils', () => {
  it.each([
    [Infinity, 0],
    [1, 0],
    [0.1, 1],
    [0.00009, 5],
    [0.000007, 6],
    [0.0000002, 7],
    [0.00000001, 8],
    [0.00000025, 8],
    [0.000024975, 8],
    [0.1 + 0.2, 1]
  ])('should count the decimal places of %d', (value, places) => {
    expect(getDecimalPlaces(value)).toBe(places)
  })

  it.each([
    [50, 100, 100],
    [100, 50, -50],
    [0, 100, 0],
    [100, 104.1, 4.1],
    [0.93, 0.94, 1.08]
  ])('should measure the change from %d to %d', (from, to, change) => {
    expect(getPercentageChange(from, to)).toBe(change)
  })

  it.each([
    ['60000', 60_000],
    [1.9, 1],
    [2_100_000_000_000_000, 2_100_000_000_000_000],
    [2_100_000_000_000_001, 0],
    ['1e300', 0],
    [Infinity, 0],
    [-5, 0],
    ['all of it', 0],
    [undefined, 0]
  ])('should read the sats of %s', (value, sats) => {
    expect(parseSats(value)).toBe(sats)
  })
})
