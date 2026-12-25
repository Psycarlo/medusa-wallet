import { StyleSheet, View } from 'react-native'
import Animated, {
  type SharedValue,
  useAnimatedStyle
} from 'react-native-reanimated'

import type { IconName } from '@/config/icons'

import MIcon from './MIcon'

type MDrawnIconProps = {
  name: IconName
  size: number
  color: string
  /** Part of it that is drawn, from 0 to 1 */
  progress: SharedValue<number>
}

/**
 * An icon that is drawn from left to right, for the ones that are written that
 * way, like a check. What hides it moves over it, so it only takes transforms.
 */
export default function MDrawnIcon({
  name,
  size,
  color,
  progress
}: MDrawnIconProps) {
  const windowStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: (progress.get() - 1) * size }]
  }))
  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: (1 - progress.get()) * size }]
  }))

  return (
    <View style={{ width: size, height: size }}>
      <Animated.View style={[styles.window, windowStyle]}>
        <Animated.View style={iconStyle}>
          <MIcon name={name} size={size} color={color} />
        </Animated.View>
      </Animated.View>
    </View>
  )
}

const styles = StyleSheet.create({
  window: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden'
  }
})
