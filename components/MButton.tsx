import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native'

import type { IconName } from '@/config/icons'
import { Colors, radius, space } from '@/styles'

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

/** Up to the 44 points that a finger needs */
const SMALL_SLOP = { top: 2, bottom: 2 }

export default function MButton({
  text,
  onPress,
  variant = 'primary',
  size = 'default',
  icon,
  loading = false,
  disabled = false,
  style
}: MButtonProps) {
  const small = size === 'small'
  // Darker instead of transparent: its text can say what is missing
  const textColor = disabled ? 'muted' : TEXT_COLORS[variant]
  const iconColor = disabled ? Colors.muted : ICON_COLORS[variant]

  return (
    <MPressable
      accessibilityLabel={text}
      accessibilityState={{ disabled, busy: loading }}
      // Also while loading, so nothing is sent twice
      disabled={disabled || loading}
      hitSlop={small ? SMALL_SLOP : undefined}
      onPress={onPress}
      style={[
        styles.button,
        small && styles.small,
        styles[variant],
        disabled && variant !== 'ghost' && styles.disabled,
        style
      ]}
    >
      <View style={[styles.content, loading && styles.hidden]}>
        {icon && <MIcon name={icon} size={small ? 16 : 18} color={iconColor} />}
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
      </View>
      {loading && (
        <View style={styles.spinner}>
          <MSpinner color={ICON_COLORS[variant]} />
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
  hidden: {
    opacity: 0
  },
  spinner: {
    position: 'absolute'
  }
})
