import { useRef } from 'react'
import { StyleSheet, View } from 'react-native'

import { WALLET_COLORS } from '@/config/colors'
import useWallets from '@/hooks/query/useWallets'
import useAmounts from '@/hooks/useAmounts'
import useT from '@/hooks/useT'
import { useWalletsStore } from '@/store/wallets'
import { Colors, radius, space } from '@/styles'
import type { Wallet } from '@/types/wallet'
import { getWalletColor } from '@/utils/wallet'

import type { MSheetRef } from './MBottomSheet'
import MIcon from './MIcon'
import MPressable from './MPressable'
import MSelectSheet from './MSelectSheet'
import MText from './MText'

type MWalletPickerProps = {
  label: string
  wallet: Wallet | undefined
  disabled?: boolean
  /** Only the list of wallets shows it */
  hidesBalance?: boolean
  onChange: (walletId: Wallet['id']) => void
}

/** The wallet that pays or receives. Only a label with a single wallet */
export default function MWalletPicker({
  label,
  wallet,
  disabled,
  hidesBalance = false,
  onChange
}: MWalletPickerProps) {
  const t = useT()
  const amounts = useAmounts()
  const wallets = useWallets()
  const walletColors = useWalletsStore((state) => state.walletColors)
  const sheetRef = useRef<MSheetRef>(null)

  const canChange = wallets.length > 1 && !disabled
  const balance = hidesBalance ? null : amounts.balance(wallet?.balance ?? 0)
  const color = wallet ? getWalletColor(wallet, walletColors) : WALLET_COLORS[0]

  return (
    <>
      <MPressable
        accessibilityLabel={[`${label}: ${wallet?.name ?? ''}`, balance]
          .filter(Boolean)
          .join(', ')}
        disabled={!canChange}
        pressedScale={0.985}
        onPress={() => sheetRef.current?.present()}
        style={styles.picker}
      >
        <View style={[styles.dot, { backgroundColor: color.l }]} />
        <View style={styles.texts}>
          <MText size="caption" color="muted">
            {label}
          </MText>
          <MText weight="medium" numberOfLines={1}>
            {wallet?.name ?? ' '}
          </MText>
        </View>
        {balance && (
          <MText
            color="muted"
            tabular
            numberOfLines={1}
            adjustsFontSizeToFit
            style={styles.balance}
          >
            {balance}
          </MText>
        )}
        {canChange && (
          <MIcon name="chevronDown" size={18} color={Colors.muted} />
        )}
      </MPressable>
      <MSelectSheet
        ref={sheetRef}
        title={t('selectWallet')}
        options={wallets.map(({ id, name, balance: sats }) => ({
          id,
          name,
          info: amounts.balance(sats)
        }))}
        selectedId={wallet?.id ?? null}
        onSelect={onChange}
      />
    </>
  )
}

const styles = StyleSheet.create({
  picker: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    borderRadius: radius.md,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: radius.full
  },
  // The name matters more when there is no space for both
  texts: {
    flex: 1,
    minWidth: '45%'
  },
  balance: {
    flexShrink: 1
  }
})
