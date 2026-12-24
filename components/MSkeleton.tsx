import { useEffect } from 'react'
import { type DimensionValue, StyleSheet } from 'react-native'
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming
} from 'react-native-reanimated'

import { Colors, radius as radii } from '@/styles'

type MSkeletonProps = {
  width: DimensionValue
  height: number
  radius?: number
}

/** Takes the place of something that is loading */
export default function MSkeleton({
  width,
  height,
  radius = radii.sm
}: MSkeletonProps) {
  const opacity = useSharedValue(1)

  useEffect(() => {
    opacity.set(withRepeat(withTiming(0.45, { duration: 900 }), -1, true))
  }, [opacity])

  const pulseStyle = useAnimatedStyle(() => ({ opacity: opacity.get() }))

  return (
    <Animated.View
      style={[
        styles.block,
        { width, height, borderRadius: radius },
        pulseStyle
      ]}
    />
  )
}

const styles = StyleSheet.create({
  block: {
    backgroundColor: Colors.raised
  }
})
