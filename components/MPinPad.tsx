import { useEffect } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming
} from 'react-native-reanimated'

import { PIN_SIZE } from '@/config/auth'
import type { IconName } from '@/config/icons'
import type usePinEntry from '@/hooks/usePinEntry'
import useT from '@/hooks/useT'
import { Colors, Motion, radius, screenPadding, space } from '@/styles'

import MButton from './MButton'
import MIcon from './MIcon'
import MNumPad from './MNumPad'
import MStep from './MStep'
import MText from './MText'

const DIGIT_ICONS: IconName[] = [
  'jellyfish',
  'fishbone',
  'speedboat',
  'bitcoin'
]

/** Its icon comes with each digit */
function Digit({ icon, filled }: { icon: IconName; filled: boolean }) {
  const progress = useSharedValue(filled ? 1 : 0)

  useEffect(() => {
    progress.set(
      filled ? withSpring(1, Motion.quickSpring) : withTiming(0, Motion.fade)
    )
  }, [progress, filled])

  const fillStyle = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ scale: interpolate(progress.get(), [0, 1], [0.6, 1]) }]
  }))

  return (
    <View style={styles.digit}>
      <Animated.View style={[styles.fill, fillStyle]}>
        <MIcon name={icon} size={26} color={Colors.onBitcoin} />
      </Animated.View>
    </View>
  )
}

type MPinPadProps = {
  title: string
  /** Place of what is asked, where there is more than one PIN to type */
  step?: number
  /** What went wrong, or how many attempts are left */
  message?: string
  entry: ReturnType<typeof usePinEntry>
  /** Shows a key for it */
  onBiometric?: () => void
  /** Shows a button for it, where there is another way in */
  onForgot?: () => void
}

export default function MPinPad({
  title,
  step = 0,
  message,
  entry,
  onBiometric,
  onForgot
}: MPinPadProps) {
  const t = useT()

  return (
    <View style={styles.container}>
      <View style={styles.top}>
        <MStep index={step} style={styles.step}>
          <MText accessibilityRole="header" size="heading" weight="bold" center>
            {title}
          </MText>
          <MText
            color={entry.phase === 'rejected' ? 'danger' : 'muted'}
            center
            accessibilityLiveRegion="assertive"
          >
            {message ?? ' '}
          </MText>
          <Animated.View
            accessible
            accessibilityLabel={t('pinDigits', {
              count: entry.digitCount,
              total: PIN_SIZE
            })}
            style={[styles.digits, entry.shakeStyle]}
          >
            {DIGIT_ICONS.slice(0, PIN_SIZE).map((icon, index) => (
              <Digit key={icon} icon={icon} filled={index < entry.digitCount} />
            ))}
          </Animated.View>
        </MStep>
        {onForgot && (
          <MButton
            text={t('forgotPin')}
            size="small"
            variant="ghost"
            style={styles.forgot}
            onPress={onForgot}
          />
        )}
      </View>
      <MNumPad
        extraKey={onBiometric ? 'BIOMETRIC' : undefined}
        onKeyPress={(key) =>
          key === 'BIOMETRIC' ? onBiometric?.() : entry.handleKey(key)
        }
      />
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: screenPadding,
    paddingVertical: space.lg
  },
  top: {
    flex: 1,
    justifyContent: 'center'
  },
  step: {
    gap: space.xs
  },
  digits: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: space.sm,
    marginTop: space.lg
  },
  digit: {
    width: 60,
    height: 60,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.raised
  },
  // Over the border
  fill: {
    position: 'absolute',
    inset: -1,
    borderRadius: radius.md,
    backgroundColor: Colors.bitcoin,
    alignItems: 'center',
    justifyContent: 'center'
  },
  forgot: {
    alignSelf: 'center',
    marginTop: space.md
  }
})
