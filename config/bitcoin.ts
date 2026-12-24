export type SupportedBitcoinUnits = 'btc' | 'sats'

export const bitcoinUnitDictionary: Record<SupportedBitcoinUnits, string> = {
  sats: 'Satoshi',
  btc: 'Bitcoin'
}
