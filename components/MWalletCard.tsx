import { LinearGradient } from 'expo-linear-gradient'
import { StyleSheet, View } from 'react-native'

import type { WalletColor } from '@/config/colors'
import useAmounts from '@/hooks/useAmounts'
import { useSettingsStore } from '@/store/settings'
import { Colors, radius, space } from '@/styles'
import type { Wallet } from '@/types/wallet'

import MAmount from './MAmount'
import MFiat from './MFiat'
import MIcon from './MIcon'
import MPressable from './MPressable'
import MText from './MText'

type MWalletCardProps = {
  wallet: Wallet
  color: WalletColor
  onPress: () => void
}

const CARD_WIDTH = 248
const CARD_HEIGHT = 148

export default function MWalletCard({
  wallet,
  color,
  onPress
}: MWalletCardProps) {
  const amounts = useAmounts()
  const hideAmounts = useSettingsStore((state) => state.hideAmounts)

  // White is hard to read on the brand orange, black on the other colors
  const isOrange = color.l === Colors.bitcoin
  const textColor = isOrange ? 'onBitcoin' : 'white'

  return (
    <MPressable
      accessibilityLabel={
        hideAmounts
          ? wallet.name
          : `${wallet.name}, ${amounts.withUnit(wallet.balance)}`
      }
      onPress={onPress}
    >
      <LinearGradient
        colors={[color.l, color.r]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.card}
      >
        {!isOrange && (
          // Keeps the texts readable where the gradient is bright
          <LinearGradient
            colors={['rgba(0, 0, 0, 0.32)', 'rgba(0, 0, 0, 0)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={StyleSheet.absoluteFill}
          />
        )}
        <View style={styles.jellyfish}>
          <MIcon
            name="jellyfish"
            size={136}
            color={
              isOrange ? 'rgba(10, 10, 10, 0.1)' : 'rgba(255, 255, 255, 0.12)'
            }
          />
        </View>
        <MText color={textColor} weight="medium" numberOfLines={1}>
          {wallet.name}
        </MText>
        <View>
          <MAmount
            sats={wallet.balance}
            size="heading"
            weight="bold"
            color={textColor}
            unitColor={textColor}
            hideable
          />
          <MFiat
            sats={wallet.balance}
            color={textColor}
            weight="medium"
            hideable
          />
        </View>
      </LinearGradient>
    </MPressable>
  )
}

const styles = StyleSheet.create({
  card: {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    borderRadius: radius.md,
    padding: space.md,
    justifyContent: 'space-between',
    overflow: 'hidden'
  },
  jellyfish: {
    position: 'absolute',
    right: -28,
    bottom: -30,
    transform: [{ rotate: '-14deg' }]
  }
})

export { CARD_HEIGHT, CARD_WIDTH }
