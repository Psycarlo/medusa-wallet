import medusa from '@/api/medusa'

const HOUR = 60 * 60

/** Calls the real price API */
describe('medusa api', () => {
  it('should know the prices of the past', async () => {
    await expect(medusa.getPrices(1_736_446_030)).resolves.toMatchObject({
      usd: 92_690.55,
      eur: 90_020.51,
      gbp: 75_365.11,
      ron: 447_676.84
    })
  })

  it('should not have prices from before it started', async () => {
    // The history starts in January 2025
    await expect(medusa.getPrices(1_700_000_000)).resolves.toBeNull()
  })

  it('should know the price of one hour ago', async () => {
    const prices = await medusa.getPrices(Math.floor(Date.now() / 1000) - HOUR)
    // Fails when the collector of prices is stopped
    expect(prices).not.toBeNull()
    expect(prices?.usd).toBeGreaterThan(0)
  })
})
