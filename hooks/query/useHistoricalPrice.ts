import { useQuery } from '@tanstack/react-query'

import prices from '@/api/prices'
import { useSettingsStore } from '@/store/settings'
import { getPriceTimestamp } from '@/utils/medusa'

/**
 * Price of one bitcoin when something happened, in the chosen currency.
 * `undefined` while loading and when nobody has it.
 */
function useHistoricalPrice(timestamp: number) {
  const fiatCurrency = useSettingsStore((state) => state.fiatCurrency)
  const priceTimestamp = getPriceTimestamp(timestamp)

  const { data } = useQuery({
    queryKey: ['price', priceTimestamp],
    queryFn: () => prices.getPricesAt(priceTimestamp),
    // The past does not change, and it is also saved on the phone
    staleTime: Infinity,
    retry: false
  })

  return data?.[fiatCurrency]
}

export default useHistoricalPrice
