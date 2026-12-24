import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { toast } from 'sonner-native'

import lnbits from '@/api/lnbits'
import MButton from '@/components/MButton'
import MColorPicker from '@/components/MColorPicker'
import MTextInput from '@/components/MTextInput'
import { WALLET_COLORS, type WalletColorId } from '@/config/colors'
import { MAX_WALLET_NAME_LENGTH } from '@/config/wallet'
import useWallets from '@/hooks/query/useWallets'
import useT from '@/hooks/useT'
import MScreen from '@/layouts/MScreen'
import MStack from '@/layouts/MStack'
import { useWalletsStore } from '@/store/wallets'
import { getErrorKey } from '@/utils/errors'

export default function NewWallet() {
  const t = useT()
  const router = useRouter()
  const queryClient = useQueryClient()
  const wallets = useWallets()
  const setWalletColor = useWalletsStore((state) => state.setWalletColor)
  const [name, setName] = useState('')
  const [color, setColor] = useState<WalletColorId>(
    WALLET_COLORS[wallets.length % WALLET_COLORS.length].id
  )

  const createWallet = useMutation({
    mutationFn: async () => {
      const wallet = await lnbits.createWallet(
        name.trim(),
        wallets[0]?.adminkey ?? ''
      )
      setWalletColor(wallet.id, color)
      // The wallet is there with or without its color
      await lnbits.updateWallet({ color }, wallet.adminkey).catch(() => {})
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['user'] })
      router.back()
    },
    onError: (error) => toast.error(t(getErrorKey(error)))
  })

  return (
    <MScreen
      title={t('newWallet')}
      leave="close"
      footer={
        <MButton
          text={t('createWallet')}
          disabled={!name.trim()}
          loading={createWallet.isPending}
          onPress={() => createWallet.mutate()}
        />
      }
    >
      <MStack gap="lg">
        <MTextInput
          autoFocus
          label={t('name')}
          placeholder={t('walletNameExample')}
          value={name}
          maxLength={MAX_WALLET_NAME_LENGTH}
          returnKeyType="done"
          onChangeText={setName}
        />
        <MColorPicker value={color} onChange={setColor} />
      </MStack>
    </MScreen>
  )
}
