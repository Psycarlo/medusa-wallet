import { useRouter } from 'expo-router'
import { StyleSheet, View } from 'react-native'

import MIcon from '@/components/MIcon'
import MPressable from '@/components/MPressable'
import MText from '@/components/MText'
import type { IconName } from '@/config/icons'
import type { SwapDirection as Direction } from '@/hooks/useSwapForm'
import useT from '@/hooks/useT'
import type { TranslationKey } from '@/locales'
import { Colors, radius, space } from '@/styles'

type DirectionTexts = {
  icons: [from: IconName, to: IconName]
  title: TranslationKey
  description: TranslationKey
}

const DIRECTIONS: Record<Direction, DirectionTexts> = {
  toOnchain: {
    icons: ['zap', 'bitcoin'],
    title: 'swap.toOnchain',
    description: 'swap.toOnchainDescription'
  },
  toLightning: {
    icons: ['bitcoin', 'zap'],
    title: 'swap.toLightning',
    description: 'swap.toLightningDescription'
  }
}

type SwapDirectionProps = {
  direction: Direction
  disabled: boolean
}

/** Large button that starts a swap */
export default function SwapDirection({
  direction,
  disabled
}: SwapDirectionProps) {
  const t = useT()
  const router = useRouter()
  const { icons, title, description } = DIRECTIONS[direction]

  return (
    <MPressable
      accessibilityLabel={`${t(title)}. ${t(description)}`}
      accessibilityState={{ disabled }}
      disabled={disabled}
      pressedScale={0.985}
      onPress={() =>
        router.navigate({ pathname: '/swap/new', params: { direction } })
      }
      style={[styles.card, disabled && styles.disabled]}
    >
      <View style={styles.icons}>
        <View style={styles.icon}>
          <MIcon name={icons[0]} size={22} color={Colors.muted} />
        </View>
        <View style={[styles.icon, styles.target]}>
          <MIcon name={icons[1]} size={22} color={Colors.bitcoin} />
        </View>
      </View>
      <View style={styles.texts}>
        <MText weight="semibold">{t(title)}</MText>
        <MText size="caption" color="muted">
          {t(description)}
        </MText>
      </View>
      <MIcon name="chevronRight" size={18} color={Colors.muted} />
    </MPressable>
  )
}

const ICON_SIZE = 44

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.md,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border
  },
  disabled: {
    opacity: 0.4
  },
  icons: {
    flexDirection: 'row'
  },
  icon: {
    width: ICON_SIZE,
    height: ICON_SIZE,
    borderRadius: radius.full,
    backgroundColor: Colors.pressed,
    alignItems: 'center',
    justifyContent: 'center'
  },
  // Over the first one, as if the sats went from one to the other
  target: {
    marginLeft: -space.sm,
    backgroundColor: Colors.bitcoinDeep,
    borderWidth: 3,
    borderColor: Colors.surface
  },
  texts: {
    flex: 1,
    gap: space.xxs
  }
})
