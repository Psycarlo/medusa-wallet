import { StyleSheet, View } from 'react-native'
import Animated, { ZoomIn } from 'react-native-reanimated'

import { PIN_SIZE } from '@/config/auth'
import type { IconName } from '@/config/icons'
import type usePinEntry from '@/hooks/usePinEntry'
import useT from '@/hooks/useT'
import { Colors, radius, screenPadding, space } from '@/styles'

import MButton from './MButton'
import MIcon from './MIcon'
import MNumPad from './MNumPad'
import MText from './MText'

const DIGIT_ICONS: IconName[] = [
  'jellyfish',
  'fishbone',
  'speedboat',
  'bitcoin'
]

type MPinPadProps = {
  title: string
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
  message,
  entry,
  onBiometric,
  onForgot
}: MPinPadProps) {
  const t = useT()

  return (
    <View style={styles.container}>
      <View style={styles.top}>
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
            <View
              key={icon}
              style={[
                styles.digit,
                index < entry.digitCount && styles.filledDigit
              ]}
            >
              {index < entry.digitCount && (
                <Animated.View entering={ZoomIn.springify().damping(16)}>
                  <MIcon name={icon} size={26} color={Colors.onBitcoin} />
                </Animated.View>
              )}
            </View>
          ))}
        </Animated.View>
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
    justifyContent: 'center',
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
    backgroundColor: Colors.raised,
    alignItems: 'center',
    justifyContent: 'center'
  },
  filledDigit: {
    backgroundColor: Colors.bitcoin
  },
  forgot: {
    alignSelf: 'center',
    marginTop: space.sm
  }
})
