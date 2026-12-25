import type { SupportedFiatCurrencies } from '@/config/fiat'

/** Price of one bitcoin in each currency */
export type FiatPrices = Partial<Record<SupportedFiatCurrencies, number>>
