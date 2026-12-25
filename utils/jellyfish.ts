import { GRAIN_UNITS } from '@/config/splash'

import { progress, smooth } from './progress'

/**
 * The jellyfish of the logo as grains of light, and how it swims. The splash
 * and the end of a payment are made of it. The functions marked as worklets
 * run on the UI thread for every frame.
 */

type Point = { x: number; y: number }

/** A grain in one frame. Its light goes from 0 to 1: Skia crashes with a color
 * out of that */
type LitGrain = Point & {
  alpha: number
  /** Dark orange, orange and almost white */
  heat: number
}

/** What never changes in a grain */
type Seated = {
  /** Place in the jellyfish, from its center and as a part of its height */
  seat: Point
  /** 0 in the bell, 1 at the end of the tentacles */
  depth: number
  phase: number
}

/** The jellyfish in one frame, the same for all its grains */
type Jellyfish = {
  x: number
  y: number
  size: number
  /** How closed it is at each depth: the tentacles follow the bell */
  squeezes: number[]
  time: number
}

/** Where the bell ends and the tentacles start, as a part of the height */
const BELL_END = 0.06
const DEPTHS = 8
/** Between the bell and the end of the tentacles, in milliseconds */
const TENTACLE_DELAY = 150

/** Change of shape when it is closed */
const NARROWER = 0.16
const LONGER = 0.07

/** Part of a contraction in which the bell closes. Opening takes longer */
const CLOSING = 0.35

/** The same numbers every time, so what is drawn is always the same */
function createRandom(seed: number) {
  'worklet'
  let state = seed
  return (min: number, max: number) => {
    state = (state * 1_664_525 + 1_013_904_223) % 4_294_967_296
    return min + (state / 4_294_967_296) * (max - min)
  }
}

function getSeat(x: number, y: number) {
  'worklet'
  const seat = { x: x / GRAIN_UNITS, y: y / GRAIN_UNITS }
  const depth = Math.max(0, (seat.y - BELL_END) / (0.5 - BELL_END))
  return { seat, depth: Math.min(depth, 1) }
}

/** How closed the bell is during one contraction, from 0 to 1 */
function getContraction(time: number, at: number, duration: number) {
  'worklet'
  const t = progress(time, at, duration)
  return t < CLOSING
    ? smooth(t / CLOSING)
    : 1 - smooth((t - CLOSING) / (1 - CLOSING))
}

/** The same contraction at each depth, from the bell to the tentacles */
function getSqueezes(time: number, getSqueeze: (time: number) => number) {
  'worklet'
  const squeezes: number[] = []
  for (let index = 0; index < DEPTHS; index++)
    squeezes.push(getSqueeze(time - (index / (DEPTHS - 1)) * TENTACLE_DELAY))
  return squeezes
}

/** Place of a grain while it is part of the jellyfish */
function getSeatPosition(
  { seat, depth, phase }: Seated,
  { x, y, size, squeezes, time }: Jellyfish
): Point {
  'worklet'
  const squeeze = squeezes[Math.round(depth * (DEPTHS - 1))]
  const wave =
    depth * size * 0.035 * Math.sin(time / 190 - depth * 5 + seat.x * 4)
  const breath = size * 0.004 * Math.sin(time / 260 + phase)
  return {
    x: x + seat.x * size * (1 - NARROWER * squeeze) + wave,
    y: y + seat.y * size * (1 + LONGER * squeeze) + breath
  }
}

/** On its way to its seat a grain turns around the jellyfish */
function swirlTo(from: Point, to: Point, t: number, swirl: number): Point {
  'worklet'
  const turn = Math.sin(Math.PI * t) * swirl
  const distance = Math.hypot(to.x - from.x, to.y - from.y) || 1
  return {
    x: from.x + (to.x - from.x) * t - ((to.y - from.y) / distance) * turn,
    y: from.y + (to.y - from.y) * t + ((to.x - from.x) / distance) * turn
  }
}

export type { Jellyfish, LitGrain, Point, Seated }
export {
  createRandom,
  getContraction,
  getSeat,
  getSeatPosition,
  getSqueezes,
  swirlTo
}
