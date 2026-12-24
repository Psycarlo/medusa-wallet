import { Easing, ReduceMotion } from 'react-native-reanimated'

const reduceMotion = ReduceMotion.System

/** Answers a touch: presses, toggles */
export const quickSpring = {
  mass: 0.6,
  damping: 18,
  stiffness: 320,
  reduceMotion
}

/** Things that move across the screen, with a bit of water in them */
export const softSpring = {
  mass: 1,
  damping: 19,
  stiffness: 170,
  reduceMotion
}

/** Things that appear or go away */
export const fade = {
  duration: 200,
  easing: Easing.out(Easing.quad),
  reduceMotion
}
