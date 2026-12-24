import prices from '@/api/prices'
import { SUPPORTED_FIAT_CURRENCIES } from '@/config/fiat'
import { mockServer } from '@/tests/helpers/server'

const HOUR = 60 * 60

/** The same price in every currency */
function createPrices(price: number) {
  return Object.fromEntries(
    SUPPORTED_FIAT_CURRENCIES.map((currency) => [currency, price])
  )
}

function now() {
  return Math.floor(Date.now() / 1000)
}

describe('prices', () => {
  describe('getRate', () => {
    it('should use the server of the user', async () => {
      const requests = mockServer(() => ({ body: { rate: 1500 } }))
      await expect(prices.getRate('eur')).resolves.toBe(1500)
      expect(requests).toHaveLength(1)
      expect(requests[0].url.pathname).toBe('/api/v1/rate/eur')
    })

    it('should ask Medusa for the currencies the server does not have', async () => {
      mockServer(({ url }) =>
        url.host === 'api.medusa.bz'
          ? { body: { unix_time: now(), bitcoin: createPrices(100_000) } }
          : { status: 404 }
      )
      await expect(prices.getRate('ron')).resolves.toBe(1000)
    })

    it('should not use an old price as the current one', async () => {
      const requests = mockServer(({ url }) => {
        if (url.host === 'api.medusa.bz')
          return {
            body: { unix_time: now() - 2 * HOUR, bitcoin: createPrices(1) }
          }
        if (url.host === 'mempool.space')
          return { body: { time: now(), USD: 50_000 } }
        return { status: 500 }
      })
      await expect(prices.getRate('usd')).resolves.toBe(2000)
      expect(requests).toHaveLength(3)
    })

    it('should fail when nobody has it', async () => {
      mockServer(({ url }) =>
        url.host === 'mempool.space'
          ? { body: { time: now(), USD: 50_000 } }
          : { status: 500 }
      )
      await expect(prices.getRate('ron')).rejects.toMatchObject({
        code: 'invalid'
      })
    })
  })

  describe('getPricesAt', () => {
    it('should ask once for each time', async () => {
      const time = 1_700_000_100
      const requests = mockServer(() => ({
        body: { unix_time: time + 60, bitcoin: createPrices(35_000) }
      }))

      const saved = await prices.getPricesAt(time)
      expect(saved?.eur).toBe(35_000)
      await expect(prices.getPricesAt(time)).resolves.toEqual(saved)
      expect(requests).toHaveLength(1)
    })

    it('should use mempool.space when Medusa is down, without saving it', async () => {
      const time = 1_700_000_280
      const requests = mockServer(({ url }) =>
        url.host === 'mempool.space'
          ? { body: { prices: [{ time, USD: 35_000, EUR: -1 }] } }
          : { status: 500 }
      )
      await expect(prices.getPricesAt(time)).resolves.toEqual({ usd: 35_000 })
      await prices.getPricesAt(time)
      expect(requests).toHaveLength(4)
    })

    it('should be null when the closest price is from another day', async () => {
      const time = 1_300_000_000
      mockServer(({ url }) =>
        url.host === 'mempool.space'
          ? { body: { prices: [{ time: time + 24 * HOUR, USD: 1 }] } }
          : { body: { unix_time: time + 24 * HOUR, bitcoin: createPrices(1) } }
      )
      await expect(prices.getPricesAt(time)).resolves.toBeNull()
    })
  })
})
