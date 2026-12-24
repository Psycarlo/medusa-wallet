/**
 * The splash in milliseconds from its first frame: plankton gathers into a
 * jellyfish, it pulses twice, swims up and sheds the light that writes
 * "Medusa". Pure, so all of it can be tested. The functions marked as worklets
 * run on the UI thread for every frame.
 */

/** Plankton shows up little by little */
export const APPEAR = { spread: 240, duration: 260 }

/** Each grain starts its way to the jellyfish between `from` and `until` */
export const GATHER = { from: 40, until: 400, shortest: 380, longest: 500 }

/** Contractions. Each one moves the jellyfish a part of its way up */
const PULSES = [
  { at: 900, duration: 320, lift: 0.05 },
  { at: 1200, duration: 320, lift: 0.07 },
  { at: 1500, duration: 620, lift: 0.88 }
]
/** Part of the pulse in which the bell closes. Opening again takes longer */
const CLOSING = 0.35
/** The water is slower than the muscle */
const LIFT_DELAY = 60

/** Grains leave the jellyfish between `from` and `until` */
export const SHED = { from: 1500, until: 1740, shortest: 320, longest: 440 }

/** The word becomes solid over its grains */
const WORD = { at: 1980, duration: 220 }
export const ASSEMBLED = WORD.at + WORD.duration
const HOLD = 350

/** The word calms down after its brightest moment */
const GLOW_DURATION = 600
const GLOW_REST = 0.35

/** With Reduce Motion everything is in its place from the beginning */
const CALM_DURATION = 250

/** First what is drawn goes away, then the cover shows the app */
const EXIT = { content: 220, cover: 260 }
const EXIT_DURATION = EXIT.content + EXIT.cover

function progress(time: number, from: number, duration: number) {
  'worklet'
  return Math.min(Math.max((time - from) / duration, 0), 1)
}

function smooth(t: number) {
  'worklet'
  return t * t * (3 - 2 * t)
}

/** How closed the bell is, from 0 to 1 */
function getSqueeze(time: number) {
  'worklet'
  for (const { at, duration } of PULSES) {
    const t = progress(time, at, duration)
    if (t <= 0 || t >= 1) continue
    return t < CLOSING
      ? smooth(t / CLOSING)
      : 1 - smooth((t - CLOSING) / (1 - CLOSING))
  }
  return 0
}

/** Part of the way up that is done, from 0 to 1 */
function getLift(time: number) {
  'worklet'
  let lift = 0
  for (const pulse of PULSES)
    lift +=
      pulse.lift * smooth(progress(time, pulse.at + LIFT_DELAY, pulse.duration))
  return lift
}

/** Opacity of the word and of the light around it */
function getWord(time: number, reducedMotion: boolean) {
  'worklet'
  if (reducedMotion) {
    const shown = progress(time, 0, CALM_DURATION)
    return { word: shown, glow: shown * GLOW_REST }
  }
  const word = progress(time, WORD.at, WORD.duration)
  const calm = smooth(progress(time, ASSEMBLED, GLOW_DURATION))
  return { word, glow: word * (1 - (1 - GLOW_REST) * calm) }
}

/** When the splash goes away by itself */
function getLeaveTime(reducedMotion: boolean) {
  'worklet'
  return (reducedMotion ? CALM_DURATION : ASSEMBLED) + HOLD
}

/** Opacity of what is drawn and of the cover, since it began to leave */
function getExit(time: number, leftAt: number | null) {
  'worklet'
  if (leftAt === null) return { content: 1, cover: 1, isGone: false }
  const elapsed = time - leftAt
  return {
    content: 1 - progress(elapsed, 0, EXIT.content),
    cover: 1 - progress(elapsed, EXIT.content, EXIT.cover),
    isGone: elapsed >= EXIT_DURATION
  }
}

export { getExit, getLeaveTime, getLift, getSqueeze, getWord, progress, smooth }
