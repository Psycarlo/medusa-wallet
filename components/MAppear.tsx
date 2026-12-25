import { useEffect } from 'react'
import type { ViewProps } from 'react-native'
import Animated, {
  type AnimatedProps,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming
} from 'react-native-reanimated'

import { Motion, space } from '@/styles'

/** How far it comes from */
const ORIGINS = {
  here: { x: 0, y: 0 },
  left: { x: -space.lg, y: 0 },
  right: { x: space.lg, y: 0 },
  below: { x: 0, y: space.sm }
}

/** Of what comes at once. It is often in the place of something else, so there
 * is no moment with nothing to see */
const FAINT = 0.3

type MAppearProps = {
  from?: keyof typeof ORIGINS
  /** Milliseconds, to come after something else */
  delay?: number
  /** It is there from the start */
  still?: boolean
} & AnimatedProps<ViewProps>

/**
 * Fades in when it is mounted, so with another `key` it does it again. Not an
 * `entering` animation: one that is interrupted by a new render can stay in
 * its first frame, with nothing to see.
 */
export default function MAppear({
  from = 'here',
  delay = 0,
  still = false,
  style,
  ...props
}: MAppearProps) {
  const { x, y } = ORIGINS[from]
  const progress = useSharedValue(still ? 1 : 0)
  const firstOpacity = delay > 0 ? 0 : FAINT

  useEffect(() => {
    progress.set(withDelay(delay, withTiming(1, Motion.enter)))
  }, [progress, delay])

  const appearStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.get(), [0, 1], [firstOpacity, 1]),
    transform: [
      { translateX: (1 - progress.get()) * x },
      { translateY: (1 - progress.get()) * y }
    ]
  }))

  return <Animated.View style={[style, appearStyle]} {...props} />
}
