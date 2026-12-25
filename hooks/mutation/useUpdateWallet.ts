import { useMutation, useQueryClient } from '@tanstack/react-query'

import lnbits from '@/api/lnbits'
import type { WalletColorId } from '@/config/colors'
import { useWalletsStore } from '@/store/wallets'
import type { User, Wallet } from '@/types/wallet'

type Changes = { name?: string; color?: WalletColorId }

/** Shown at once, and undone when the server says no */
function useUpdateWallet(wallet: Wallet | undefined) {
  const queryClient = useQueryClient()
  const setWalletColor = useWalletsStore((state) => state.setWalletColor)

  return useMutation({
    mutationFn: async (changes: Changes) => {
      if (wallet) await lnbits.updateWallet(changes, wallet.adminkey)
    },
    onMutate: async (changes) => {
      await queryClient.cancelQueries({ queryKey: ['user'] })
      const previous = queryClient.getQueryData<User>(['user'])

      queryClient.setQueryData<User>(
        ['user'],
        (user) =>
          user && {
            ...user,
            wallets: user.wallets.map((item) =>
              item.id === wallet?.id ? { ...item, ...changes } : item
            )
          }
      )
      // Old servers do not keep the color, so it is also saved here
      if (wallet && changes.color) setWalletColor(wallet.id, changes.color)
      return { previous }
    },
    onError: (_error, _changes, context) => {
      queryClient.setQueryData(['user'], context?.previous)
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['user'] })
  })
}

export default useUpdateWallet
