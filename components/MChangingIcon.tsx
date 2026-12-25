import { useEffect } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming
} from 'react-native-reanimated'

import type { IconName } from '@/config/icons'
import { Motion } from '@/styles'

import MIcon from './MIcon'

/** Of the one that can't be seen */
const SMALL = 0.4

type Look = { name: IconName; color: string }

type MChangingIconProps = {
  icon: Look
  /** What it turns into */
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

  useEffect(() => {
    progress.set(withTiming(changed ? 1 : 0, Motion.fade))
  }, [progress, changed])

  const iconStyle = useAnimatedStyle(() => ({
    opacity: 1 - progress.get(),
    transform: [{ scale: interpolate(progress.get(), [0, 1], [1, SMALL]) }]
  }))
  const otherStyle = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ scale: interpolate(progress.get(), [0, 1], [SMALL, 1]) }]
  }))

  return (
    <View>
      <Animated.View style={iconStyle}>
        <MIcon size={size} {...icon} />
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, otherStyle]}>
        <MIcon size={size} {...other} />
      </Animated.View>
    </View>
  )
}
