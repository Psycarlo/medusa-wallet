import { MAX_PRICE_TIME_DIFFERENCE } from '@/config/medusa'
import { MedusaPriceSchema } from '@/schemas/prices'
import type { FiatPrices } from '@/types/fiat'

import { request } from './http'

const BASE_URL = 'https://api.medusa.bz'
const API_URL = `${BASE_URL}/v1`
// TODO: serve prices without credentials: these ones are public in this repo
const USERNAME = 'medusa'
const PASSWORD = '1qsVbvTYxNtrrZgA'

const credentials = btoa(`${USERNAME}:${PASSWORD}`)

const headers = { Authorization: `Basic ${credentials}` }

/**
 * Bitcoin price in every supported fiat currency at `timestamp` (seconds), or
 * `null` when the API has none close to that time.
 */
async function getPrices(timestamp: number): Promise<FiatPrices | null> {
  const { unix_time: priceTime, bitcoin } = await request(
    `${API_URL}/btcPriceAll?unix_time=${timestamp}`,
    { schema: MedusaPriceSchema, headers }
  )

  // The API always answers with the closest price it has
  if (Math.abs(priceTime - timestamp) > MAX_PRICE_TIME_DIFFERENCE) return null

  return bitcoin
}

export default { getPrices }
