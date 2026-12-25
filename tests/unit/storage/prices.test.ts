import { getSavedPrices, savePrices } from '@/storage/prices'

describe('saved prices', () => {
  it('should keep a limited number of them, the newest ones', () => {
    for (let timestamp = 1; timestamp <= 1001; timestamp++)
      savePrices(timestamp, { usd: timestamp })

    expect(getSavedPrices(1)).toBeNull()
    expect(getSavedPrices(101)).toBeNull()
    expect(getSavedPrices(102)).toEqual({ usd: 102 })
    expect(getSavedPrices(1001)).toEqual({ usd: 1001 })
  })
})
