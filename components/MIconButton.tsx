import { type StyleProp, StyleSheet, type ViewStyle } from 'react-native'

import type { IconName } from '@/config/icons'
import { Colors, radius, touchSize } from '@/styles'

import MIcon from './MIcon'
import MPressable from './MPressable'

type MIconButtonProps = {
  icon: IconName
  /** What it does, for screen readers */
  label: string
  onPress: () => void
  variant?: 'plain' | 'surface'
  size?: number
  color?: string
  style?: StyleProp<ViewStyle>
}

export default function MIconButton({
  icon,
  label,
  onPress,
  variant = 'plain',
  size = 22,
  color,
  style
}: MIconButtonProps) {
  return (
    <MPressable
      accessibilityLabel={label}
      pressedScale={0.9}
      onPress={onPress}
      style={[styles.button, variant === 'surface' && styles.surface, style]}
    >
      <MIcon name={icon} size={size} color={color} />
    </MPressable>
  )
}

const styles = StyleSheet.create({
  button: {
    width: touchSize,
    height: touchSize,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center'
  },
  surface: {
    backgroundColor: Colors.raised,
    borderWidth: 1,
    borderColor: Colors.border
  }
})
