import { useEffect } from 'react'

import useAccountId from '@/hooks/useAccountId'
import useAppActive from '@/hooks/useAppActive'
import useOnline from '@/hooks/useOnline'
import { useSplashStore } from '@/store/splash'
import { continueSwaps } from '@/swaps'

/**
 * Continues the unfinished swap when the app opens, when it comes back, when
 * the connection does and when the account it needs is there. Also without a
 * session: the sats of a swap do not wait for somebody to sign in.
 */
export default function SwapServices() {
  const active = useAppActive()
  const accountId = useAccountId()
  const online = useOnline()
  // Opening the wallet takes a moment, and the splash has to be smooth
  const splashGone = useSplashStore((state) => state.gone)

  useEffect(() => {
    // The engine tries again by itself, and the next time does the rest
    if (active && splashGone) continueSwaps().catch(() => {})
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- the engine finds the account and the connection by itself, once they are there
  }, [active, splashGone, accountId, online])

  return null
}
