import { useEffect } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming
} from 'react-native-reanimated'

import type { IconName } from '@/config/icons'
import { Motion } from '@/styles'

import MDrawnIcon from './MDrawnIcon'
import MIcon from './MIcon'

/** Of the one that can't be seen */
const SMALL = 0.25
/** Until the other icon has made room, in milliseconds */
const DRAW_DELAY = 70

type Look = { name: IconName; color: string }

type MChangingIconProps = {
  icon: Look
  /** What it turns into. A check is drawn, the others grow */
  other: Look
  changed: boolean
  size: number
}

/** An icon that turns into another one, e.g. into a check once it is done */
export default function MChangingIcon({
  icon,
  other,
  changed,
  size
}: MChangingIconProps) {
  const progress = useSharedValue(changed ? 1 : 0)
  const drawn = useSharedValue(1)
  const isCheck = other.name === 'check'

  useEffect(() => {
    if (changed && progress.get() < 1)
      drawn.set(
        withSequence(
          withTiming(0, { duration: 0 }),
          withDelay(DRAW_DELAY, withTiming(1, Motion.draw))
        )
      )
    progress.set(withTiming(changed ? 1 : 0, Motion.fade))
  }, [progress, drawn, changed])

  // One after the other: both at once would look like a third icon
  const iconStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.get(), [0, 0.5], [1, 0], 'clamp'),
    transform: [{ scale: interpolate(progress.get(), [0, 1], [1, SMALL]) }]
  }))
  const otherStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.get(), [0.5, 1], [0, 1], 'clamp'),
    transform: [
      {
        scale: interpolate(progress.get(), [0, 1], [isCheck ? 1 : SMALL, 1])
      }
    ]
  }))

  return (
    <View>
      <Animated.View style={iconStyle}>
        <MIcon size={size} {...icon} />
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, otherStyle]}>
        {isCheck ? (
          <MDrawnIcon size={size} progress={drawn} {...other} />
        ) : (
          <MIcon size={size} {...other} />
        )}
      </Animated.View>
    </View>
  )
}
