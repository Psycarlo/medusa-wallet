import { useQuery } from '@tanstack/react-query'

import prices from '@/api/prices'
import { useSettingsStore } from '@/store/settings'

const REFRESH_INTERVAL = 60_000

/** Sats per unit of the chosen currency, 0 while it is unknown */
function useRate() {
  const fiatCurrency = useSettingsStore((state) => state.fiatCurrency)

  const { data } = useQuery({
    queryKey: ['rate', fiatCurrency],
    queryFn: () => prices.getRate(fiatCurrency),
    staleTime: REFRESH_INTERVAL,
    refetchInterval: REFRESH_INTERVAL
  })

  return data ?? 0
}

export default useRate
