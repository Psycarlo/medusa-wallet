import type { SupportedFiatCurrencies } from '@/config/fiat'
import { SATOSHIS_IN_BITCOIN } from '@/constants/btc'
import { getSavedPrices, savePrices } from '@/storage/prices'
import type { FiatPrices } from '@/types/fiat'

import { ApiError } from './http'
import lnbits from './lnbits'
import medusa from './medusa'
import mempool from './mempool'

type RateSource = (fiat: SupportedFiatCurrencies) => Promise<number>

function toRate(prices: FiatPrices | null, fiat: SupportedFiatCurrencies) {
  const price = prices?.[fiat]
  if (!price) throw new ApiError('invalid')
  return SATOSHIS_IN_BITCOIN / price
}

// LNbits only serves the currencies its admin allowed and mempool.space only
// 7, so the Medusa API is the only source for most of them
const RATE_SOURCES: RateSource[] = [
  lnbits.getRate,
  async (fiat) =>
    toRate(await medusa.getPrices(Math.floor(Date.now() / 1000)), fiat),
  async (fiat) => toRate(await mempool.getCurrentPrices(), fiat)
]

/** Sats per unit of `fiat`, from the first source that has it */
async function getRate(fiat: SupportedFiatCurrencies) {
  let lastError: unknown
  for (const source of RATE_SOURCES) {
    try {
      // The next one is only asked when this one fails
      // oxlint-disable-next-line no-await-in-loop
      return await source(fiat)
    } catch (error) {
      lastError = error
    }
  }
  throw lastError
}

/**
 * Bitcoin prices at a time in the past (seconds), kept on the device because
 * they never change. `null` when nobody has them.
 */
async function getPricesAt(timestamp: number): Promise<FiatPrices | null> {
  const saved = getSavedPrices(timestamp)
  if (saved) return saved

  try {
    const prices = await medusa.getPrices(timestamp)
    if (prices) {
      savePrices(timestamp, prices)
      return prices
    }
  } catch {
    // Down: the next source may still have it
  }

  // Not saved, because most currencies are missing: Medusa may have them later
  return mempool.getPrices(timestamp)
}

export default { getPricesAt, getRate }
