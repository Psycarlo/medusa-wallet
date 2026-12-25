import { MAX_PRICE_TIME_DIFFERENCE } from '@/config/medusa'
import {
  MempoolHistoricalPriceSchema,
  MempoolPriceSchema
} from '@/schemas/prices'
import type { FiatPrices } from '@/types/fiat'
import parse from '@/utils/parse'

import { request } from './http'

const API_URL = 'https://mempool.space/api/v1'

/** Current prices, only in the 7 currencies mempool.space follows */
async function getCurrentPrices(): Promise<FiatPrices> {
  const prices = await request(`${API_URL}/prices`, {
    schema: MempoolPriceSchema
  })
  return parse.toFiatPrices(prices)
}

/** Prices at `timestamp` (seconds), `null` when there are none close to it */
async function getPrices(timestamp: number): Promise<FiatPrices | null> {
  const { prices } = await request(
    `${API_URL}/historical-price?timestamp=${timestamp}`,
    { schema: MempoolHistoricalPriceSchema }
  )

  const [price] = prices
  if (!price || Math.abs(price.time - timestamp) > MAX_PRICE_TIME_DIFFERENCE)
    return null

  return parse.toFiatPrices(price)
}

export default { getCurrentPrices, getPrices }
