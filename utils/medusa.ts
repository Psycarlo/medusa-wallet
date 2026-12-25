import { LNBITS_DEFAULT_URL } from '@/config/lnbits'
import { HISTORICAL_PRICES_INTERVAL, MEDUSA_URL } from '@/config/medusa'

import { getHost, normalizeBaseUrl } from './url'

/**
 * Time in seconds to ask the price of something that happened at `timestamp`
 * (milliseconds). Payments close to each other get the same one.
 */
function getPriceTimestamp(timestamp: number) {
  const seconds = timestamp / 1000
  return (
    Math.floor(seconds / HISTORICAL_PRICES_INTERVAL) *
    HISTORICAL_PRICES_INTERVAL
  )
}

/**
 * Lightning address of a paylink. LNbits serves them on its own host, except
 * the default server, whose addresses live on the Medusa domain.
 */
function getPaylinkAddress(username: string, lnbitsUrl: string) {
  const domain =
    normalizeBaseUrl(lnbitsUrl) === LNBITS_DEFAULT_URL
      ? MEDUSA_URL
      : getHost(lnbitsUrl)

  return `${username}@${domain}`
}

export { getPaylinkAddress, getPriceTimestamp }
