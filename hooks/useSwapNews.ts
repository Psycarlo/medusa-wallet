import { getActiveSwap, useSwapsStore } from '@/store/swaps'
import { MIN_ONCHAIN_PAYOUT } from '@/swaps/limits'

import useSwapBalance from './query/useSwapBalance'
import useAccountId from './useAccountId'

const NOTHING = { active: undefined, waiting: 0 }

/** What the user has to know about swaps without going to Bridge */
function useSwapNews() {
  const accountId = useAccountId()
  const ownerId = useSwapsStore((state) => state.wallet?.ownerId)
  const active = useSwapsStore(getActiveSwap)
  const { data } = useSwapBalance({ live: false })

  // They belong to somebody else (see `SwapGate`)
  if (!accountId || ownerId !== accountId) return NOTHING
  if (active) return { active, waiting: 0 }

  const { held = 0, deposited = 0, arriving = 0 } = data ?? {}
  const waiting = [held, deposited, arriving]
    .filter((sats) => sats >= MIN_ONCHAIN_PAYOUT)
    .reduce((total, sats) => total + sats, 0)
  return { active, waiting }
}

export default useSwapNews
