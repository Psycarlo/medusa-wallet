import { StyleSheet, Text } from 'react-native'

import { Colors, Typography } from '@/styles'

type MTextProps = {
  color?: keyof typeof colors
  size?: Typography.TextSize
  weight?: keyof typeof weights
  center?: boolean
  /** Digits of the same width, so amounts do not jump when they change */
  tabular?: boolean
} & React.ComponentPropsWithRef<typeof Text>

/** Large text from the system settings, without breaking amounts and tabs */
const MAX_FONT_SCALE = 1.4

export default function MText({
  color = 'white',
  size = 'body',
  weight = 'regular',
  center = false,
  tabular = false,
  style,
  ...props
}: MTextProps) {
  return (
    <Text
      maxFontSizeMultiplier={MAX_FONT_SCALE}
      style={[
        Typography.textSizes[size],
        colors[color],
        weights[weight],
        center && styles.center,
        tabular && styles.tabular,
        style
      ]}
      {...props}
    />
  )
}

const colors = StyleSheet.create({
  white: { color: Colors.white },
  muted: { color: Colors.muted },
  bitcoin: { color: Colors.bitcoin },
  onBitcoin: { color: Colors.onBitcoin },
  danger: { color: Colors.danger }
})

const weights = StyleSheet.create({
  regular: { fontFamily: Typography.regular },
  medium: { fontFamily: Typography.medium },
  semibold: { fontFamily: Typography.semibold },
  bold: { fontFamily: Typography.bold }
})

const styles = StyleSheet.create({
  center: {
    textAlign: 'center'
  },
  tabular: {
    fontVariant: ['tabular-nums']
  }
})
