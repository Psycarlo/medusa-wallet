import { createMMKV } from 'react-native-mmkv'

import type { FiatPrices } from '@/types/fiat'

/** About 400 KB. Older payments are looked up again when they are opened */
const MAX_SAVED_PRICES = 1000

/**
 * Past bitcoin prices, one entry for each time, so saving one does not write
 * the others again. Public data: no need for encryption.
 */
const storage = createMMKV({ id: 'medusa.prices' })

function getSavedPrices(timestamp: number): FiatPrices | null {
  const value = storage.getString(String(timestamp))
  return value ? (JSON.parse(value) as FiatPrices) : null
}

function savePrices(timestamp: number, prices: FiatPrices) {
  storage.set(String(timestamp), JSON.stringify(prices))
  if (storage.length <= MAX_SAVED_PRICES) return

  // A tenth at a time, so this does not run on every new price
  const oldest = storage
    .getAllKeys()
    .sort((a, b) => Number(a) - Number(b))
    .slice(0, storage.length - MAX_SAVED_PRICES * 0.9)
  for (const key of oldest) storage.remove(key)
}

export { getSavedPrices, savePrices }
