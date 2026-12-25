/** Part of the way that is done, from 0 to 1 */
function progress(time: number, from: number, duration: number) {
  'worklet'
  return Math.min(Math.max((time - from) / duration, 0), 1)
}

/** Starts and ends slowly */
function smooth(t: number) {
  'worklet'
  return t * t * (3 - 2 * t)
}

/** Fast at first, like what is thrown into the water */
function slowDown(t: number) {
  'worklet'
  return 1 - (1 - t) ** 3
}

export { progress, slowDown, smooth }
