import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useRef } from 'react'
import { toast } from 'sonner-native'

import lnbits from '@/api/lnbits'
import type { MSheetRef } from '@/components/MBottomSheet'
import MCard from '@/components/MCard'
import MColorPicker from '@/components/MColorPicker'
import MConfirmSheet from '@/components/MConfirmSheet'
import MEmptyState from '@/components/MEmptyState'
import MListItem from '@/components/MListItem'
import MTextSheet from '@/components/MTextSheet'
import { MAX_WALLET_NAME_LENGTH } from '@/config/wallet'
import useUpdateWallet from '@/hooks/mutation/useUpdateWallet'
import useWallets from '@/hooks/query/useWallets'
import useAmounts from '@/hooks/useAmounts'
import useFormat from '@/hooks/useFormat'
import useT from '@/hooks/useT'
import MScreen from '@/layouts/MScreen'
import MStack from '@/layouts/MStack'
import { useWalletsStore } from '@/store/wallets'
import { getErrorKey } from '@/utils/errors'
import { getWalletColor, isDefaultWallet } from '@/utils/wallet'

export default function WalletSettings() {
  const t = useT()
  const router = useRouter()
  const format = useFormat()
  const amounts = useAmounts()
  const queryClient = useQueryClient()
  const { id } = useLocalSearchParams<{ id: string }>()

  const wallets = useWallets()
  const wallet = wallets.find((item) => item.id === id)
  const walletColors = useWalletsStore((state) => state.walletColors)
  const nameSheetRef = useRef<MSheetRef>(null)
  const deleteSheetRef = useRef<MSheetRef>(null)

  const updateWallet = useUpdateWallet(wallet)
  const deleteWallet = useMutation({
    mutationFn: () => lnbits.deleteWallet(id, wallet?.adminkey ?? ''),
    onSuccess: () => {
      deleteSheetRef.current?.dismiss()
      router.dismissTo('/')
      queryClient.invalidateQueries({ queryKey: ['user'] })
      toast.success(t('walletDeleted'))
    },
    onError: (error) => toast.error(t(getErrorKey(error)))
  })

  if (!wallet)
    return (
      <MScreen>
        <MEmptyState icon="wallet" title={t('walletNotFound')} />
      </MScreen>
    )

  /** Why it can't be deleted */
  function getDeleteProblem() {
    if (!wallet || isDefaultWallet(wallet.id, wallets))
      return t('deleteDefaultWallet')
    if (wallet.balance >= 1)
      return t('deleteWalletWithBalance', {
        amount: amounts.withUnit(wallet.balance)
      })
    return undefined
  }

  const deleteProblem = getDeleteProblem()

  return (
    <MScreen title={t('walletSettings')}>
      <MStack gap="lg">
        <MCard list>
          <MListItem
            icon="pencil"
            title={t('name')}
            subtitle={wallet.name}
            onPress={() => nameSheetRef.current?.present()}
          />
          <MListItem
            icon="clock"
            title={t('createdAt')}
            subtitle={format.date(wallet.createdAt)}
          />
        </MCard>
        <MCard>
          <MColorPicker
            value={getWalletColor(wallet, walletColors).id}
            onChange={(color) =>
              updateWallet.mutate(
                { color },
                { onError: (error) => toast.error(t(getErrorKey(error))) }
              )
            }
          />
        </MCard>
        <MCard list>
          <MListItem
            icon="trash"
            title={t('deleteWallet')}
            subtitle={deleteProblem}
            danger={!deleteProblem}
            onPress={
              deleteProblem
                ? undefined
                : () => deleteSheetRef.current?.present()
            }
          />
        </MCard>
      </MStack>
      <MTextSheet
        ref={nameSheetRef}
        title={t('name')}
        value={wallet.name}
        maxLength={MAX_WALLET_NAME_LENGTH}
        validate={(name) => (name.trim() ? undefined : t('errors.required'))}
        loading={updateWallet.isPending}
        onSave={(name) =>
          updateWallet.mutate(
            { name },
            {
              onSuccess: () => nameSheetRef.current?.dismiss(),
              onError: (error) => toast.error(t(getErrorKey(error)))
            }
          )
        }
      />
      <MConfirmSheet
        ref={deleteSheetRef}
        title={t('deleteWalletQuestion', { name: wallet.name })}
        description={t('deleteWalletDescription')}
        confirm={t('deleteWallet')}
        loading={deleteWallet.isPending}
        onConfirm={() => deleteWallet.mutate()}
      />
    </MScreen>
  )
}
