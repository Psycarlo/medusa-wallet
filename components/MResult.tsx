import { useEffect } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, {
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring
} from 'react-native-reanimated'

import type { IconName } from '@/config/icons'
import { Colors, radius, space } from '@/styles'

import MIcon from './MIcon'
import MText from './MText'

type Tone = 'success' | 'pending' | 'danger'

const TONES: Record<Tone, { icon: IconName; color: string; soft: string }> = {
  success: { icon: 'check', color: Colors.onBitcoin, soft: Colors.bitcoin },
  pending: {
    icon: 'hourglass',
    color: Colors.bitcoin,
    soft: Colors.bitcoinSoft
  },
  danger: { icon: 'close', color: Colors.danger, soft: Colors.dangerSoft }
}

type MResultProps = {
  tone: Tone
  title: string
  description?: string
  /** Amounts, details and what to do next */
  children?: React.ReactNode
}

/** How something with money in it ended */
export default function MResult({
  tone,
  title,
  description,
  children
}: MResultProps) {
  const { icon, color, soft } = TONES[tone]
  const reducedMotion = useReducedMotion()

  // Not an `entering` animation: one that is interrupted by a new render can
  // stay in its first frame, without the icon
  const scale = useSharedValue(reducedMotion ? 1 : 0)
  useEffect(() => {
    scale.set(withSpring(1, { damping: 14, mass: 0.8 }))
  }, [scale])
  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.get() }]
  }))

  return (
    <View style={styles.result}>
      <Animated.View
        style={[styles.icon, { backgroundColor: soft }, iconStyle]}
      >
        <MIcon name={icon} size={40} color={color} />
      </Animated.View>
      <Animated.View
        entering={reducedMotion ? undefined : FadeInDown.delay(120)}
        style={styles.texts}
      >
        <MText
          accessibilityRole="header"
          accessibilityLiveRegion="assertive"
          size="heading"
          weight="bold"
          center
        >
          {title}
        </MText>
        {!!description && (
          <MText color="muted" center>
            {description}
          </MText>
        )}
        {children}
      </Animated.View>
    </View>
  )
}

const styles = StyleSheet.create({
  result: {
    alignItems: 'center',
    gap: space.lg,
    paddingVertical: space.xl
  },
  icon: {
    width: 88,
    height: 88,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center'
  },
  texts: {
    alignSelf: 'stretch',
    gap: space.xs
  }
})
