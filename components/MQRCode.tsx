import { useEffect } from 'react'
import { StyleSheet, useWindowDimensions, View } from 'react-native'
import QRCode from 'react-native-qrcode-svg'
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming
} from 'react-native-reanimated'

import { Colors, radius, screenPadding, space } from '@/styles'

import MAppear from './MAppear'
import MIcon from './MIcon'
import MText from './MText'

const LOGO = require('@/assets/images/medusa-logo.png')
const MAX_SIZE = 272
/** Part of the height a code can take, so small phones keep its buttons */
const MAX_HEIGHT = 0.36
const PADDING = space.md

type MQRCodeProps = {
  /** Without a value it shows `placeholder` */
  value: string | undefined
  label: string
  loading?: boolean
  placeholder?: string
}

/**
 * Dark on white: some scanners do not read the inverted ones. The quiet zone
 * is the padding of the card.
 */
export default function MQRCode({
  value,
  label,
  loading = false,
  placeholder
}: MQRCodeProps) {
  const { width, height } = useWindowDimensions()
  const size = Math.min(
    MAX_SIZE,
    width - (screenPadding + PADDING) * 2,
    height * MAX_HEIGHT
  )
  const pulse = useSharedValue(1)

  useEffect(() => {
    pulse.set(
      loading
        ? withRepeat(withTiming(0.45, { duration: 800 }), -1, true)
        : withTiming(1)
    )
  }, [loading, pulse])

  const pulseStyle = useAnimatedStyle(() => ({ opacity: pulse.get() }))

  if (value && !loading)
    return (
      <MAppear
        key={value}
        accessible
        accessibilityRole="image"
        accessibilityLabel={label}
      >
        <View style={styles.card}>
          <QRCode
            value={value}
            size={size}
            color={Colors.dark}
            backgroundColor={Colors.white}
            // Leaves enough of the code around the logo
            ecl="M"
            logo={LOGO}
            logoSize={size * 0.17}
            logoMargin={4}
            logoBorderRadius={radius.sm}
            logoBackgroundColor={Colors.white}
          />
        </View>
      </MAppear>
    )

  return (
    <Animated.View
      style={[
        styles.card,
        styles.empty,
        { width: size + PADDING * 2, height: size + PADDING * 2 },
        pulseStyle
      ]}
    >
      <MIcon name="jellyfish" size={56} color={Colors.bitcoin} />
      {!loading && !!placeholder && (
        <MText color="muted" center>
          {placeholder}
        </MText>
      )}
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  card: {
    padding: PADDING,
    borderRadius: radius.lg,
    backgroundColor: Colors.white
  },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    padding: space.xl,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border
  }
})
