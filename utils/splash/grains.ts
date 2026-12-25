import {
  GRAIN_TONES,
  GRAIN_UNITS,
  SPLASH_GRAINS,
  WORDMARK
} from '@/config/splash'

import {
  createRandom,
  getSeat,
  getSeatPosition,
  getSqueezes,
  type Jellyfish,
  type LitGrain,
  type Point,
  type Seated,
  swirlTo
} from '../jellyfish'
import { progress, smooth } from '../progress'
import {
  APPEAR,
  ASSEMBLED,
  GATHER,
  getLift,
  getSqueeze,
  SHED
} from './timeline'

/**
 * The grains of the splash. Their whole way is decided once, and the worklets
 * only read it for every frame.
 */

/** Where things are, in points of the screen */
type Stage = {
  width: number
  /** Center of the jellyfish, before and after swimming up */
  center: Point
  restY: number
  /** Height of the jellyfish. It ends smaller, next to the word */
  size: number
  word: Point & { scale: number; width: number }
}

type Grain = Seated & {
  tone: number
  /** Place as plankton, and how it is carried by the water */
  start: Point
  swirl: number
  appearAt: number
  gatherAt: number
  gatherDuration: number
  diameter: number
  /** Only of the ones that write the word */
  shed: {
    at: number
    duration: number
    from: Point
    to: Point
    swing: number
  } | null
}

const JELLYFISH = { share: 0.52, max: 230, end: 0.62 }
const WORD = { share: 0.46, max: 210 }
/** Between the jellyfish and the word */
const GAP = 22

const SEED = 21

function getStage(width: number, height: number): Stage {
  const size = Math.min(width * JELLYFISH.share, JELLYFISH.max)
  const wordWidth = Math.min(width * WORD.share, WORD.max)
  const scale = wordWidth / WORDMARK.width
  const wordHeight = WORDMARK.height * scale
  const restSize = size * JELLYFISH.end

  // In the end both are centered together
  const top = (height - (restSize + GAP + wordHeight)) / 2
  return {
    width,
    center: { x: width / 2, y: height / 2 },
    restY: top + restSize / 2,
    size,
    word: {
      x: (width - wordWidth) / 2,
      y: top + restSize + GAP,
      scale,
      width: wordWidth
    }
  }
}

function getJellyfish(time: number, stage: Stage): Jellyfish {
  'worklet'
  const { center, restY, size } = stage
  const lift = getLift(time)
  return {
    x: center.x,
    y: center.y + (restY - center.y) * lift,
    size: size * (1 + (JELLYFISH.end - 1) * lift),
    squeezes: getSqueezes(time, getSqueeze),
    time
  }
}

function createGrains(stage: Stage): Grain[] {
  'worklet'
  const random = createRandom(SEED)
  const { center, size, word } = stage
  const { shed, stay } = SPLASH_GRAINS

  function createGrain(x: number, y: number, tone: number): Grain {
    // Plankton is all around, a bit more in the middle
    const angle = random(0, Math.PI * 2)
    const distance = Math.sqrt(random(0.04, 1)) * stage.width * 0.75
    return {
      ...getSeat(x, y),
      tone: tone / GRAIN_TONES,
      start: {
        x: center.x + Math.cos(angle) * distance,
        y: center.y + Math.sin(angle) * distance * 1.25
      },
      phase: random(0, Math.PI * 2),
      swirl: random(0.12, 0.3) * size,
      appearAt: random(0, APPEAR.spread),
      gatherAt: random(GATHER.from, GATHER.until),
      gatherDuration: random(GATHER.shortest, GATHER.longest),
      diameter: random(1.4, 2.7),
      shed: null
    }
  }

  const grains: Grain[] = []
  for (let index = 0; index < shed.length; index += 5) {
    const [x, y, tone, wordX, wordY] = shed.slice(index, index + 5)
    const grain = createGrain(x, y, tone)
    const { from, until, shortest, longest } = SHED
    // The end of the tentacles goes first
    const order = 0.7 * (1 - grain.depth) + random(0, 0.3)
    const at = from + (until - from) * order
    grain.shed = {
      at,
      from: getSeatPosition(grain, getJellyfish(at, stage)),
      duration: random(shortest, longest),
      to: {
        x: word.x + (wordX / GRAIN_UNITS) * word.width,
        y: word.y + (wordY / GRAIN_UNITS) * word.width
      },
      swing: random(-14, 14)
    }
    grains.push(grain)
  }
  for (let index = 0; index < stay.length; index += 3) {
    const [x, y, tone] = stay.slice(index, index + 3)
    grains.push(createGrain(x, y, tone))
  }
  return grains
}

function getGrainPosition(grain: Grain, jellyfish: Jellyfish): Point {
  'worklet'
  const { start, phase, swirl, gatherAt, gatherDuration, shed } = grain
  const { time } = jellyfish

  if (shed && time > shed.at) {
    const t = smooth(progress(time, shed.at, shed.duration))
    const { from, to, swing } = shed
    return {
      x: from.x + (to.x - from.x) * t + swing * Math.sin(Math.PI * t),
      y: from.y + (to.y - from.y) * t
    }
  }

  const seat = getSeatPosition(grain, jellyfish)
  const t = smooth(progress(time, gatherAt, gatherDuration))
  if (t >= 1) return seat

  const drift = time / 420 + phase
  const drifted = {
    x: start.x + Math.cos(drift) * 6,
    y: start.y + Math.sin(drift) * 6
  }
  return swirlTo(drifted, seat, t, swirl)
}

/** Opacity and heat of a grain (see `LitGrain`) */
function getGrainLight(grain: Grain, { squeezes, time }: Jellyfish) {
  'worklet'
  const { appearAt, gatherAt, gatherDuration, tone, shed } = grain
  const shown = progress(time, appearAt, APPEAR.duration)
  const gathered = smooth(progress(time, gatherAt, gatherDuration))
  const pulse = squeezes[0] * 0.18

  const alpha = Math.min(
    shown * (0.35 + gathered * (0.2 + 0.45 * tone) + pulse),
    1
  )
  const heat = Math.min(0.25 + gathered * (0.1 + 0.4 * tone) + pulse, 1)
  if (!shed || time < shed.at) return { alpha, heat }

  const landed = progress(time, shed.at, shed.duration)
  // The solid word takes over, and two of them would look blurred
  const left = 1 - progress(time, ASSEMBLED - 160, 160)
  return {
    alpha: (alpha + (1 - alpha) * landed) * left,
    heat: heat + (1 - heat) * landed
  }
}

function getGrain(grain: Grain, jellyfish: Jellyfish): LitGrain {
  'worklet'
  const { x, y } = getGrainPosition(grain, jellyfish)
  const { alpha, heat } = getGrainLight(grain, jellyfish)
  return { x, y, alpha, heat }
}

export type { Stage }
export {
  createGrains,
  getGrain,
  getGrainLight,
  getGrainPosition,
  getJellyfish,
  getStage
}
