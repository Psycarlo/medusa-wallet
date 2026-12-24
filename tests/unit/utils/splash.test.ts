import {
  createGrains,
  getGrainLight,
  getGrainPosition,
  getJellyfish,
  getStage
} from '@/utils/splash/grains'
import {
  ASSEMBLED,
  getExit,
  getLeaveTime,
  getLift,
  getSqueeze,
  getWord
} from '@/utils/splash/timeline'

const FRAME = 1000 / 60
const WIDTH = 390
const HEIGHT = 844
const stage = getStage(WIDTH, HEIGHT)
const grains = createGrains(stage)

function getFrames(until: number) {
  return Array.from({ length: Math.ceil(until / FRAME) }, (_, i) => i * FRAME)
}

describe('splash timeline', () => {
  it('should be short', () => {
    expect(getLeaveTime(false)).toBeLessThanOrEqual(2600)
    expect(getLeaveTime(true)).toBeLessThanOrEqual(600)
  })

  it('should swim up without going back', () => {
    const lifts = getFrames(ASSEMBLED).map(getLift)
    expect(lifts[0]).toBe(0)
    expect(getLift(ASSEMBLED)).toBeCloseTo(1)
    expect(lifts.every((lift, i) => i === 0 || lift >= lifts[i - 1])).toBe(true)
  })

  it('should pulse, and rest open', () => {
    const squeezes = getFrames(ASSEMBLED).map(getSqueeze)
    expect(Math.max(...squeezes)).toBeGreaterThan(0.95)
    expect(Math.max(...squeezes)).toBeLessThanOrEqual(1)
    expect(Math.min(...squeezes)).toBe(0)
    expect(getSqueeze(ASSEMBLED)).toBe(0)
  })

  it('should have the word written before it leaves', () => {
    expect(getWord(0, false).word).toBe(0)
    expect(getWord(getLeaveTime(false), false).word).toBe(1)
    expect(getWord(getLeaveTime(true), true).word).toBe(1)
  })

  it('should take the drawing away before the cover', () => {
    expect(getExit(5000, null)).toEqual({ content: 1, cover: 1, isGone: false })
    expect(getExit(220, 0)).toEqual({ content: 0, cover: 1, isGone: false })
    expect(getExit(480, 0)).toEqual({ content: 0, cover: 0, isGone: true })
  })
})

describe('splash grains', () => {
  it('should always be the same', () => {
    expect(createGrains(stage)).toEqual(grains)
  })

  it('should gather into a jellyfish in the middle', () => {
    const time = 895
    const jellyfish = getJellyfish(time, stage)
    const positions = grains.map((grain) => getGrainPosition(grain, jellyfish))
    const room = stage.size * 0.6
    for (const { x, y } of positions) {
      expect(Math.abs(x - WIDTH / 2)).toBeLessThan(room)
      expect(Math.abs(y - HEIGHT / 2)).toBeLessThan(room)
    }
  })

  it('should end on the word', () => {
    const jellyfish = getJellyfish(ASSEMBLED, stage)
    const { word } = stage
    const writers = grains.filter(({ shed }) => shed)
    expect(writers.length).toBeGreaterThan(100)
    for (const grain of writers) {
      const { x, y } = getGrainPosition(grain, jellyfish)
      expect(x).toBeGreaterThanOrEqual(word.x - 1)
      expect(x).toBeLessThanOrEqual(word.x + word.width + 1)
      expect(y).toBeGreaterThanOrEqual(word.y - 1)
      expect(y).toBeLessThanOrEqual(word.y + word.width * 0.25)
    }
  })

  it('should never jump or show wrong colors', () => {
    const sample = grains.filter((_, index) => index % 40 === 0)
    const frames = getFrames(getLeaveTime(false)).map((time) =>
      getJellyfish(time, stage)
    )

    for (const grain of sample) {
      let previous = getGrainPosition(grain, frames[0])
      for (const jellyfish of frames) {
        const position = getGrainPosition(grain, jellyfish)
        const { alpha, heat } = getGrainLight(grain, jellyfish)
        const step = Math.hypot(
          position.x - previous.x,
          position.y - previous.y
        )
        expect(step).toBeLessThan(60)
        expect(alpha).toBeGreaterThanOrEqual(0)
        expect(alpha).toBeLessThanOrEqual(1)
        expect(heat).toBeGreaterThanOrEqual(0)
        expect(heat).toBeLessThanOrEqual(1)
        previous = position
      }
    }
  })
})
