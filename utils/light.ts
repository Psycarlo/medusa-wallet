import { GRAIN_TONES, SPLASH_GRAINS } from '@/config/splash'

import {
  createRandom,
  getContraction,
  getSeat,
  getSeatPosition,
  getSqueezes,
  type Jellyfish,
  type LitGrain,
  type Point,
  type Seated,
  swirlTo
} from './jellyfish'
import { progress, slowDown, smooth } from './progress'

/**
 * How money that arrived or left is told, in the language of the splash. What
 * comes in is light from the whole screen that gathers into a jellyfish. What
 * goes out rises from the button that sent it, and the jellyfish swims away.
 * Both leave the check of the result behind. In milliseconds, and pure so all
 * of it can be tested.
 */

type Way = 'in' | 'out'

/** Where it happens, in points of the screen */
type LightStage = {
  way: Way
  width: number
  height: number
  /** Center of the check */
  center: Point
}

type LightGrain = Seated & {
  tone: number
  start: Point
  swirl: number
  gatherAt: number
  gatherDuration: number
  diameter: number
  /** When it leaves its seat, and its place in the disc of the check. The
   * grains without it swim away */
  restAt: number
  rest: Point | null
  /** Where it jumps to when the disc is there, for a few of them */
  spark: Point | null
}

/** One frame: what is the same for all the grains */
type LightFrame = {
  time: number
  jellyfish: Jellyfish
  /** How far it has swum, and what is left of it on the screen */
  lift: number
  left: number
  shown: number
  pulse: number
  /** Opacity of the disc that takes the place of its grains */
  disc: number
}

/** Height of the jellyfish, and of the disc with the check */
const JELLYFISH_SIZE = 136
const DISC_SIZE = 88
/** With the size of a grain it covers the disc */
const REST_RADIUS = DISC_SIZE / 2 - 1.5

const APPEAR = 90
const GATHER = { from: 0, until: 130, shortest: 330, longest: 430 }
const PULSE = { at: 470, duration: 480 }
/** The grains of the disc leave their seats, the tentacles last */
const REST = { from: 620, until: 710, duration: 190 }
/** The one that goes away is thrown by its own pulse */
const SWIM = { at: 580, duration: 700 }

/** The disc is solid, and the light that is left jumps out of it */
const LANDED = 880
const SPARK_DURATION = 640
const LIGHT_END = LANDED + SPARK_DURATION

const DISC = { at: 790, duration: 90, swell: 400 }
const CHECK = { at: LANDED, duration: 240 }

/** Part of the grains that stay for the disc when the jellyfish leaves */
const STAY_SHARE = 0.45
const SPARK_SHARE = 0.22

const SEED = 8

/** The grains of the splash that never leave the jellyfish are enough */
function createLight({ way, width, height, center }: LightStage) {
  'worklet'
  const random = createRandom(SEED)
  const { stay: seats } = SPLASH_GRAINS

  const grains: LightGrain[] = []
  for (let index = 0; index < seats.length; index += 3) {
    const seated = getSeat(seats[index], seats[index + 1])
    const angle = random(0, Math.PI * 2)
    const stays = way === 'in' || random(0, 1) < STAY_SHARE
    const jumps = stays && random(0, 1) < SPARK_SHARE
    // The ones that jump out again wait at the edge
    const distance = Math.sqrt(random(jumps ? 0.8 : 0, 1)) * REST_RADIUS
    const jump = DISC_SIZE * random(0.7, 1.35)

    grains.push({
      ...seated,
      tone: seats[index + 2] / GRAIN_TONES,
      phase: random(0, Math.PI * 2),
      // The button is as wide as the screen, and it is at the bottom
      start:
        way === 'in'
          ? { x: random(-0.05, 1.05) * width, y: random(0, 0.95) * height }
          : { x: random(0.08, 0.92) * width, y: random(0.9, 0.95) * height },
      swirl:
        random(0.15, 0.45) * JELLYFISH_SIZE * (random(0, 1) < 0.5 ? -1 : 1),
      gatherAt: random(GATHER.from, GATHER.until),
      gatherDuration: random(GATHER.shortest, GATHER.longest),
      diameter: random(1.7, 3.4),
      restAt: REST.from + (REST.until - REST.from) * seated.depth,
      rest: stays
        ? {
            x: center.x + Math.cos(angle) * distance,
            y: center.y + Math.sin(angle) * distance
          }
        : null,
      spark: jumps
        ? {
            x: center.x + Math.cos(angle) * jump,
            y: center.y + Math.sin(angle) * jump
          }
        : null
    })
  }
  return grains
}

function getPulse(time: number) {
  'worklet'
  return getContraction(time, PULSE.at, PULSE.duration)
}

/** The disc under the check, that swells when the light lands in it */
function getDisc(time: number) {
  'worklet'
  const shown = progress(time, DISC.at, DISC.duration)
  const swell = progress(time, DISC.at, DISC.swell)
  return {
    opacity: shown,
    scale: 0.9 + 0.1 * shown + 0.09 * Math.sin(Math.PI * smooth(swell))
  }
}

function getLightFrame(time: number, { way, center }: LightStage): LightFrame {
  'worklet'
  const { x, y } = center
  const squeezes = getSqueezes(time, getPulse)
  const swum = way === 'out' ? progress(time, SWIM.at, SWIM.duration) : 0
  const lift = smooth(swum) * (y + JELLYFISH_SIZE)
  return {
    time,
    jellyfish: { x, y, size: JELLYFISH_SIZE, squeezes, time },
    lift,
    // Gone before it is out of the screen
    left: 1 - progress(lift, y * 0.5, y * 0.6),
    shown: progress(time, 0, APPEAR),
    pulse: squeezes[0] * 0.25,
    disc: getDisc(time).opacity
  }
}

/** Runs hundreds of times in each frame, so it does nothing twice */
function getLightGrain(grain: LightGrain, frame: LightFrame): LitGrain {
  'worklet'
  const { rest, spark, tone, start } = grain
  const { time, lift, left, shown, pulse, disc } = frame

  if (rest && disc === 1) {
    if (!spark || time >= LIGHT_END)
      return { x: rest.x, y: rest.y, alpha: 0, heat: 0 }
    const jumped = progress(time, LANDED, SPARK_DURATION)
    const t = slowDown(jumped)
    return {
      x: rest.x + (spark.x - rest.x) * t,
      y: rest.y + (spark.y - rest.y) * t,
      alpha: 1 - jumped,
      heat: 0.8 - 0.4 * jumped
    }
  }

  const gathered = smooth(progress(time, grain.gatherAt, grain.gatherDuration))
  const seat = getSeatPosition(grain, frame.jellyfish)
  if (!rest) seat.y -= lift
  const { x, y } =
    gathered < 1 ? swirlTo(start, seat, gathered, grain.swirl) : seat
  const alpha = Math.min(
    shown * (0.6 + gathered * (0.1 + 0.3 * tone) + pulse),
    1
  )
  const heat = Math.min(0.45 + gathered * 0.35 * tone + pulse, 1)
  if (!rest) return { x, y, alpha: alpha * left, heat }

  const t = smooth(progress(time, grain.restAt, REST.duration))
  return {
    x: x + (rest.x - x) * t,
    y: y + (rest.y - y) * t,
    // The disc takes over, and both of them would be too much light
    alpha: (alpha + (1 - alpha) * t) * (1 - disc),
    heat: heat + (0.75 - heat) * t
  }
}

/** Part of the check that is drawn */
function getCheck(time: number) {
  'worklet'
  return slowDown(progress(time, CHECK.at, CHECK.duration))
}

/** Of the light around the disc */
function getGlow(time: number) {
  'worklet'
  const rising = progress(time, REST.until, LANDED - REST.until)
  const falling = progress(time, LANDED, SPARK_DURATION)
  return rising * (1 - slowDown(falling))
}

export type { LightStage, Way }
export {
  createLight,
  DISC_SIZE,
  getCheck,
  getDisc,
  getGlow,
  getLightFrame,
  getLightGrain,
  LANDED,
  LIGHT_END
}
