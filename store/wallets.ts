import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

import type { WalletColorId } from '@/config/colors'
import { mmkvStorage } from '@/storage/mmkv'
import type { Wallet } from '@/types/wallet'

type WalletsState = {
  /**
   * Chosen colors. Also saved on the server, but older versions of LNbits
   * ignore them. Kept after signing out: wallet ids never repeat.
   */
  walletColors: Record<Wallet['id'], WalletColorId>
}

type WalletsActions = {
  setWalletColor: (walletId: Wallet['id'], color: WalletColorId) => void
}

/**
 * v0 also stored wallets, payments and the Lightning address, now kept by
 * TanStack Query, and the gradient of each color instead of its id
 */
function migrateWalletsState(
  persistedState: unknown,
  version: number
): WalletsState {
  if (version >= 1) return persistedState as WalletsState

  const { walletColors = {} } = (persistedState ?? {}) as {
    walletColors?: Record<string, { id: WalletColorId }>
  }
  return {
    walletColors: Object.fromEntries(
      Object.entries(walletColors).map(([walletId, { id }]) => [walletId, id])
    )
  }
}

const useWalletsStore = create<WalletsState & WalletsActions>()(
  persist(
    (set) => ({
      walletColors: {},
      setWalletColor: (walletId, color) => {
        set(({ walletColors }) => ({
          walletColors: { ...walletColors, [walletId]: color }
        }))
      }
    }),
    {
      name: 'medusa-wallets',
      storage: createJSONStorage(() => mmkvStorage),
      version: 1,
      migrate: migrateWalletsState
    }
  )
)

export { useWalletsStore }
