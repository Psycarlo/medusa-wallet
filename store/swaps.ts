import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

import { isFinished, type Swap } from '@/machines/swap'
import { mmkvStorage } from '@/storage/mmkv'

/** Finished swaps that are kept */
const MAX_FINISHED = 100

type SwapWalletInfo = {
  /** Account that created the swap wallet (see `getAccountId`) */
  ownerId: string
  /** Whether the user has seen the phrase and said that it is saved */
  backedUp: boolean
}

type SwapsState = {
  /** Newest first. Only the first one can be unfinished */
  swaps: Swap[]
  /** `null` until the first swap. Its phrase is in the secure storage */
  wallet: SwapWalletInfo | null
}

type SwapsActions = {
  /** Adds the swap, or replaces it when it is already there */
  saveSwap: (swap: Swap) => void
  setWallet: (wallet: SwapWalletInfo) => void
}

const useSwapsStore = create<SwapsState & SwapsActions>()(
  persist(
    (set) => ({
      swaps: [],
      wallet: null,
      saveSwap: (swap) => {
        set(({ swaps }) => ({
          swaps: swaps.some(({ id }) => id === swap.id)
            ? swaps.map((saved) => (saved.id === swap.id ? swap : saved))
            : [swap, ...swaps].slice(0, MAX_FINISHED)
        }))
      },
      setWallet: (wallet) => {
        set({ wallet })
      }
    }),
    {
      name: 'medusa-swaps',
      storage: createJSONStorage(() => mmkvStorage),
      version: 1
    }
  )
)

/** The unfinished swap: there is never more than one */
function getActiveSwap({ swaps }: Pick<SwapsState, 'swaps'>) {
  const [last] = swaps
  return last && !isFinished(last) ? last : null
}

export { getActiveSwap, useSwapsStore }
