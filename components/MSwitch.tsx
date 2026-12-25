import { useEffect } from 'react'
import { StyleSheet } from 'react-native'
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSpring
} from 'react-native-reanimated'

import { Colors, Motion, radius } from '@/styles'

const KNOB_SIZE = 22
const PADDING = 3
const WIDTH = 46
const TRAVEL = WIDTH - KNOB_SIZE - PADDING * 2

/** Only shows the state: what holds it is what gets pressed */
export default function MSwitch({ value }: { value: boolean }) {
  const progress = useSharedValue(value ? 1 : 0)

  useEffect(() => {
    progress.set(withSpring(value ? 1 : 0, Motion.quickSpring))
  }, [progress, value])

  const trackStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      progress.get(),
      [0, 1],
      [Colors.pressed, Colors.bitcoin]
    )
  }))
  const knobStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      progress.get(),
      [0, 1],
      [Colors.muted, Colors.white]
    ),
    transform: [{ translateX: progress.get() * TRAVEL }]
  }))

  return (
    <Animated.View style={[styles.track, trackStyle]}>
      <Animated.View style={[styles.knob, knobStyle]} />
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  track: {
    width: WIDTH,
    padding: PADDING,
    borderRadius: radius.full
  },
  knob: {
    width: KNOB_SIZE,
    height: KNOB_SIZE,
    borderRadius: radius.full
  }
})
