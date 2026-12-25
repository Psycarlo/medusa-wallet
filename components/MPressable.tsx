import {
  type GestureResponderEvent,
  Pressable,
  type PressableProps,
  type StyleProp,
  StyleSheet,
  type ViewStyle
} from 'react-native'
import {
  createAnimatedComponent,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring
} from 'react-native-reanimated'

import { Motion } from '@/styles'

const AnimatedPressable = createAnimatedComponent(Pressable)

const PRESSED_OPACITY = 0.75

type MPressableProps = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>
  /** Size while pressed. Wide things need less of it */
  pressedScale?: number
}

/** Everything that can be touched, so all of it answers the same way */
export default function MPressable({
  style,
  pressedScale = 0.97,
  onPressIn,
  onPressOut,
  ...props
}: MPressableProps) {
  const pressed = useSharedValue(0)
  // The animated style wins over `style`, so it has to start from its opacity
  const { opacity: ownOpacity } = StyleSheet.flatten(style) ?? {}
  const opacity = typeof ownOpacity === 'number' ? ownOpacity : 1

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity * interpolate(pressed.get(), [0, 1], [1, PRESSED_OPACITY]),
    transform: [
      { scale: interpolate(pressed.get(), [0, 1], [1, pressedScale]) }
    ]
  }))

  function handlePressIn(event: GestureResponderEvent) {
    pressed.set(withSpring(1, Motion.quickSpring))
    onPressIn?.(event)
  }

  function handlePressOut(event: GestureResponderEvent) {
    pressed.set(withSpring(0, Motion.quickSpring))
    onPressOut?.(event)
  }

  return (
    <AnimatedPressable
      accessibilityRole="button"
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={[style, animatedStyle]}
      {...props}
    />
  )
}
