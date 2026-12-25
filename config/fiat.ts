export const SUPPORTED_FIAT_CURRENCIES = [
  'usd',
  'eur',
  'gbp',
  'cad',
  'brl',
  'aud',
  'cny',
  'inr',
  'jpy',
  'chf',
  'hkd',
  'sgd',
  'sek',
  'krw',
  'nok',
  'nzd',
  'mxn',
  'twd',
  'zar',
  'dkk',
  'pln',
  'thb',
  'czk',
  'aed',
  'try',
  'huf',
  'sar',
  'php',
  'myr',
  'cop',
  'rub',
  'ron'
] as const
export type SupportedFiatCurrencies = (typeof SUPPORTED_FIAT_CURRENCIES)[number]

type FiatDetails = {
  symbol: string
  code: string
  /** 2 when it is not said */
  decimals?: number
}

export const fiatCurrencyDictionary: Record<
  SupportedFiatCurrencies,
  FiatDetails
> = {
  usd: {
    symbol: '$',
    code: 'USD'
  },
  aed: {
    symbol: 'د.إ',
    code: 'AED'
  },
  aud: {
    symbol: 'AU$',
    code: 'AUD'
  },
  brl: {
    symbol: 'R$',
    code: 'BRL'
  },
  cad: {
    symbol: 'CA$',
    code: 'CAD'
  },
  chf: {
    symbol: 'CHF',
    code: 'CHF'
  },
  cny: {
    symbol: '¥',
    code: 'CNY'
  },
  cop: {
    symbol: '$',
    code: 'COP',
    decimals: 0
  },
  czk: {
    symbol: 'Kč',
    code: 'CZK'
  },
  dkk: {
    symbol: 'kr',
    code: 'DKK'
  },
  eur: {
    symbol: '€',
    code: 'EUR'
  },
  gbp: {
    symbol: '£',
    code: 'GBP'
  },
  hkd: {
    symbol: 'HK$',
    code: 'HKD'
  },
  huf: {
    symbol: 'Ft',
    code: 'HUF',
    decimals: 0
  },
  inr: {
    symbol: '₹',
    code: 'INR'
  },
  jpy: {
    symbol: '¥',
    code: 'JPY',
    decimals: 0
  },
  krw: {
    symbol: '₩',
    code: 'KRW',
    decimals: 0
  },
  mxn: {
    symbol: '$',
    code: 'MXN'
  },
  myr: {
    symbol: 'RM',
    code: 'MYR'
  },
  nok: {
    symbol: 'kr',
    code: 'NOK'
  },
  nzd: {
    symbol: 'NZ$',
    code: 'NZD'
  },
  php: {
    symbol: '₱',
    code: 'PHP'
  },
  pln: {
    symbol: 'zł',
    code: 'PLN'
  },
  ron: {
    symbol: 'lei',
    code: 'RON'
  },
  rub: {
    symbol: '₽',
    code: 'RUB'
  },
  sar: {
    symbol: 'ر.س',
    code: 'SAR'
  },
  sek: {
    symbol: 'kr',
    code: 'SEK'
  },
  sgd: {
    symbol: 'S$',
    code: 'SGD'
  },
  thb: {
    symbol: '฿',
    code: 'THB'
  },
  try: {
    symbol: '₺',
    code: 'TRY'
  },
  twd: {
    symbol: 'NT$',
    code: 'TWD'
  },
  zar: {
    symbol: 'R',
    code: 'ZAR'
  }
}
