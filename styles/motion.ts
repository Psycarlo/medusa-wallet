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

/** What was there makes room for something else */
export const exit = {
  duration: 140,
  easing: Easing.out(Easing.quad),
  reduceMotion
}

/** A line that is drawn, like the one of a check */
export const draw = {
  duration: 260,
  easing: Easing.bezier(0.45, 0, 0.2, 1),
  reduceMotion
}

/** Goes out from something that is still happening, with a rest at the end */
export const wave = {
  duration: 2400,
  easing: Easing.out(Easing.quad),
  reduceMotion
}

/** The same as `fade` with some way to go, e.g. the next step of a task */
export const enter = {
  duration: 280,
  easing: Easing.bezier(0.23, 1, 0.32, 1),
  reduceMotion
}
