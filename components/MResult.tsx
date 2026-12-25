import { useEffect } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming
} from 'react-native-reanimated'

import type { IconName } from '@/config/icons'
import { Colors, Motion, radius, space } from '@/styles'
import haptics from '@/utils/haptics'

import MAppear from './MAppear'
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

/** One after the other, in milliseconds */
const RING_DELAYS = [80, 260]
const TEXTS_DELAY = 80
const CHILDREN_DELAY = 150

/** Leaves the icon like a wave */
function Ring({ delay }: { delay: number }) {
  const progress = useSharedValue(0)

  useEffect(() => {
    progress.set(withDelay(delay, withTiming(1, Motion.ripple)))
  }, [progress, delay])

  const ringStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.get(), [0, 0.1, 1], [0, 0.35, 0]),
    transform: [{ scale: interpolate(progress.get(), [0, 1], [1, 1.6]) }]
  }))

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.ring, ringStyle]} />
  )
}

type MResultProps = {
  tone: Tone
  title: string
  description?: string
  /** It ended now, and not some day in the past: this can be seen and felt */
  fresh?: boolean
  /** Amounts, details and what to do next */
  children?: React.ReactNode
}

/** How something with money in it ended */
export default function MResult({
  tone,
  title,
  description,
  fresh = false,
  children
}: MResultProps) {
  const { icon, color, soft } = TONES[tone]
  const appeared = useSharedValue(fresh ? 0 : 1)

  useEffect(() => {
    if (!fresh) return
    appeared.set(withSpring(1, Motion.softSpring))
    if (tone === 'success') haptics.success()
    if (tone === 'danger') haptics.error()
  }, [appeared, fresh, tone])

  const iconStyle = useAnimatedStyle(() => ({
    opacity: Math.min(appeared.get() * 2, 1),
    transform: [{ scale: interpolate(appeared.get(), [0, 1], [0.5, 1]) }]
  }))

  return (
    <View style={styles.result}>
      <View>
        {fresh &&
          tone === 'success' &&
          RING_DELAYS.map((delay) => <Ring key={delay} delay={delay} />)}
        <Animated.View
          style={[styles.icon, { backgroundColor: soft }, iconStyle]}
        >
          <MIcon name={icon} size={40} color={color} />
        </Animated.View>
      </View>
      <View style={styles.texts}>
        <MAppear
          still={!fresh}
          from="below"
          delay={TEXTS_DELAY}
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
        </MAppear>
        {children && (
          <MAppear still={!fresh} from="below" delay={CHILDREN_DELAY}>
            {children}
          </MAppear>
        )}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  result: {
    alignItems: 'center',
    gap: space.lg,
    paddingVertical: space.xl
  },
  ring: {
    borderRadius: radius.full,
    backgroundColor: Colors.bitcoin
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
