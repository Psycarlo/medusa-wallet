import {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming
} from 'react-native-reanimated'

import { Motion } from '@/styles'

const DISTANCE = 14
const STEP = { duration: 55 }

/** Says no */
function useShake() {
  const x = useSharedValue(0)

  function shake() {
    x.set(
      withSequence(
        withTiming(DISTANCE, STEP),
        withTiming(-DISTANCE, STEP),
        withTiming(DISTANCE / 2, STEP),
        withSpring(0, Motion.quickSpring)
      )
    )
  }

  const shakeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: x.get() }]
  }))

  return { shake, shakeStyle }
}

export default useShake
