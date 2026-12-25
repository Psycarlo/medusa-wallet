import { useEffect } from 'react'
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native'
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming
} from 'react-native-reanimated'

import type { IconName } from '@/config/icons'
import { Colors, Motion, radius, space } from '@/styles'
import haptics from '@/utils/haptics'

import MChangingIcon from './MChangingIcon'
import MIcon from './MIcon'
import MPressable from './MPressable'
import MSpinner from './MSpinner'
import MText from './MText'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'

type MButtonProps = {
  text: string
  onPress: () => void
  variant?: Variant
  /** `small` is for buttons next to other content */
  size?: 'default' | 'small'
  icon?: IconName
  /** For what is done at once, like copying: its icon turns into a check and
   * its text into this one, while `done` */
  doneText?: string
  done?: boolean
  loading?: boolean
  disabled?: boolean
  style?: StyleProp<ViewStyle>
}

const TEXT_COLORS = {
  primary: 'onBitcoin',
  secondary: 'white',
  ghost: 'muted',
  danger: 'danger'
} as const

const ICON_COLORS: Record<Variant, string> = {
  primary: Colors.onBitcoin,
  secondary: Colors.white,
  ghost: Colors.muted,
  danger: Colors.danger
}

type ContentProps = {
  icon: IconName
  text: string
  doneText: string
  done: boolean
  iconSize: number
  iconColor: string
  textColor: React.ComponentProps<typeof MText>['color']
}

/** Turns into what was done. Both texts are in the middle of the button, and
 * its size is the one of the first */
function ChangingContent({
  icon,
  text,
  doneText,
  done,
  iconSize,
  iconColor,
  textColor
}: ContentProps) {
  const progress = useSharedValue(done ? 1 : 0)
  const width = useSharedValue(0)
  const doneWidth = useSharedValue(0)

  useEffect(() => {
    progress.set(withTiming(done ? 1 : 0, Motion.enter))
  }, [progress, done])

  const contentStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: ((width.get() - doneWidth.get()) / 2) * progress.get() }
    ]
  }))
  const textStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.get(), [0, 0.45], [1, 0], 'clamp'),
    transform: [{ translateY: -progress.get() * space.sm }]
  }))
  const doneStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.get(), [0.45, 1], [0, 1], 'clamp'),
    transform: [{ translateY: (1 - progress.get()) * space.sm }]
  }))

  return (
    <Animated.View style={[styles.content, contentStyle]}>
      <MChangingIcon
        icon={{ name: icon, color: iconColor }}
        other={{ name: 'check', color: iconColor }}
        changed={done}
        size={iconSize}
      />
      <View style={styles.text}>
        <Animated.View
          style={textStyle}
          onLayout={({ nativeEvent }) => width.set(nativeEvent.layout.width)}
        >
          <MText color={textColor} weight="semibold" numberOfLines={1}>
            {text}
          </MText>
        </Animated.View>
        <Animated.View style={[styles.doneText, doneStyle]}>
          <MText
            color={textColor}
            weight="semibold"
            numberOfLines={1}
            onLayout={({ nativeEvent }) =>
              doneWidth.set(nativeEvent.layout.width)
            }
          >
            {doneText}
          </MText>
        </Animated.View>
      </View>
    </Animated.View>
  )
}

/** Up to the 44 points that a finger needs */
const SMALL_SLOP = { top: 2, bottom: 2 }

export default function MButton({
  text,
  onPress,
  variant = 'primary',
  size = 'default',
  icon,
  doneText,
  done = false,
  loading = false,
  disabled = false,
  style
}: MButtonProps) {
  const small = size === 'small'
  // Darker instead of transparent: its text can say what is missing
  const textColor = disabled ? 'muted' : TEXT_COLORS[variant]
  const iconColor = disabled ? Colors.muted : ICON_COLORS[variant]
  const iconSize = small ? 16 : 18

  function handlePress() {
    haptics.tap()
    onPress()
  }

  return (
    <MPressable
      accessibilityLabel={text}
      accessibilityState={{ disabled, busy: loading }}
      // Also while loading, so nothing is sent twice
      disabled={disabled || loading}
      hitSlop={small ? SMALL_SLOP : undefined}
      onPress={handlePress}
      style={[
        styles.button,
        small && styles.small,
        styles[variant],
        disabled && variant !== 'ghost' && styles.disabled,
        style
      ]}
    >
      <View style={[styles.content, loading && styles.hidden]}>
        {icon && doneText ? (
          <ChangingContent
            icon={icon}
            text={text}
            doneText={doneText}
            done={done}
            iconSize={iconSize}
            iconColor={iconColor}
            textColor={textColor}
          />
        ) : (
          <>
            {icon && <MIcon name={icon} size={iconSize} color={iconColor} />}
            <MText
              color={textColor}
              weight="semibold"
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
              style={styles.text}
            >
              {text}
            </MText>
          </>
        )}
      </View>
      {loading && (
        <View style={styles.spinner}>
          <MSpinner color={iconColor} />
        </View>
      )}
    </MPressable>
  )
}

const styles = StyleSheet.create({
  button: {
    minHeight: 54,
    borderRadius: radius.full,
    paddingHorizontal: space.lg,
    justifyContent: 'center',
    alignItems: 'center'
  },
  small: {
    minHeight: 40,
    paddingHorizontal: space.md
  },
  primary: {
    backgroundColor: Colors.bitcoin
  },
  secondary: {
    backgroundColor: Colors.raised,
    borderWidth: 1,
    borderColor: Colors.border
  },
  ghost: {
    backgroundColor: Colors.transparent
  },
  danger: {
    backgroundColor: Colors.dangerSoft
  },
  disabled: {
    backgroundColor: Colors.raised
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs
  },
  text: {
    flexShrink: 1
  },
  // Wide enough for any text, and only as wide as it is inside
  doneText: {
    position: 'absolute',
    left: 0,
    width: 280,
    flexDirection: 'row'
  },
  hidden: {
    opacity: 0
  },
  spinner: {
    position: 'absolute'
  }
})
