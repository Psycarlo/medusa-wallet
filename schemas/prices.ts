import { z } from 'zod'

import {
  SUPPORTED_FIAT_CURRENCIES,
  type SupportedFiatCurrencies
} from '@/config/fiat'

// Unknown currencies are ignored so new ones don't break parsing
export const MedusaPriceSchema = z.object({
  unix_time: z.number(),
  bitcoin: z.object(
    Object.fromEntries(
      SUPPORTED_FIAT_CURRENCIES.map((currency) => [currency, z.number()])
    ) as Record<SupportedFiatCurrencies, z.ZodNumber>
  )
})

/** `{ time, USD, EUR, ... }` */
export const MempoolPriceSchema = z.record(z.string(), z.number())

/** Currencies without a price for that time come as -1 or 0 */
export const MempoolHistoricalPriceSchema = z.object({
  prices: z.array(MempoolPriceSchema)
})
