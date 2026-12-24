import { useQuery } from '@tanstack/react-query'
import { useIsFocused } from 'expo-router'

import { useSwapsStore } from '@/store/swaps'
import { getSwapBalance } from '@/swaps'

/** Nobody tells when a late deposit arrives */
const REFRESH_INTERVAL = 30_000

type Options = {
  /** `false` where it is not the reason to be on the screen */
  live?: boolean
}

/** Sats on the phone, left there by a swap or by a late deposit */
function useSwapBalance({ live = true }: Options = {}) {
  const hasWallet = useSwapsStore((state) => state.wallet !== null)
  const isFocused = useIsFocused()

  return useQuery({
    queryKey: ['swapBalance'],
    queryFn: () => getSwapBalance(),
    enabled: hasWallet,
    // The tabs stay mounted: only the one on the screen asks
    subscribed: isFocused,
    refetchInterval: live && REFRESH_INTERVAL
  })
}

export default useSwapBalance
