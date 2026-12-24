import { getDecimalPlaces, getPercentageChange } from '@/utils/number'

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
})
