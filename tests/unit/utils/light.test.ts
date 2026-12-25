import {
  createLight,
  DISC_SIZE,
  getCheck,
  getDisc,
  getGlow,
  getLightFrame,
  getLightGrain,
  LANDED,
  LIGHT_END,
  type Way
} from '@/utils/light'

const FRAME = 1000 / 60
const center = { x: 195, y: 190 }

function getStage(way: Way) {
  return { way, width: 390, height: 844, center }
}

const times = Array.from({ length: LIGHT_END / FRAME + 1 }, (_, i) => i * FRAME)

describe.each<Way>(['in', 'out'])('light that goes %s', (way) => {
  const stage = getStage(way)
  const grains = createLight(stage)

  it('should always be the same', () => {
    expect(createLight(stage)).toEqual(grains)
  })

  it('should gather into a jellyfish where the check will be', () => {
    const frame = getLightFrame(575, stage)
    for (const grain of grains) {
      const { x, y } = getLightGrain(grain, frame)
      expect(Math.abs(x - center.x)).toBeLessThan(DISC_SIZE)
      expect(Math.abs(y - center.y)).toBeLessThan(DISC_SIZE)
    }
  })

  it('should fill the disc before it is solid', () => {
    const frame = getLightFrame(LANDED, stage)
    const resting = grains.filter(({ rest }) => rest)
    expect(resting.length).toBeGreaterThan(250)
    for (const grain of resting) {
      const { x, y } = getLightGrain(grain, frame)
      const distance = Math.hypot(x - center.x, y - center.y)
      expect(distance).toBeLessThanOrEqual(DISC_SIZE / 2)
    }
  })

  it('should never jump', () => {
    for (const grain of grains.filter((_, index) => index % 20 === 0)) {
      let previous = getLightGrain(grain, getLightFrame(0, stage))
      for (const time of times) {
        const place = getLightGrain(grain, getLightFrame(time, stage))
        expect(
          Math.hypot(place.x - previous.x, place.y - previous.y)
        ).toBeLessThan(65)
        previous = place
      }
    }
  })

  it('should only have colors that Skia can draw, and end dark', () => {
    for (const time of times) {
      const frame = getLightFrame(time, stage)
      for (const grain of grains.filter((_, index) => index % 20 === 0)) {
        const { alpha, heat } = getLightGrain(grain, frame)
        expect(alpha).toBeGreaterThanOrEqual(0)
        expect(alpha).toBeLessThanOrEqual(1)
        expect(heat).toBeGreaterThanOrEqual(0)
        expect(heat).toBeLessThanOrEqual(1)
      }
    }
    const last = getLightFrame(LIGHT_END, stage)
    expect(
      grains.every((grain) => getLightGrain(grain, last).alpha === 0)
    ).toBe(true)
  })
})

describe('light', () => {
  it('should come from the whole screen, and leave from the button', () => {
    const arriving = createLight(getStage('in')).map(({ start }) => start.y)
    const leaving = createLight(getStage('out')).map(({ start }) => start.y)
    expect(Math.max(...arriving) - Math.min(...arriving)).toBeGreaterThan(700)
    expect(Math.min(...leaving)).toBeGreaterThan(700)
  })

  it('should swim out of the screen', () => {
    const stage = getStage('out')
    const leaving = createLight(stage).filter(({ rest }) => !rest)
    const last = getLightFrame(LIGHT_END, stage)
    expect(leaving.length).toBeGreaterThan(250)
    for (const grain of leaving)
      expect(getLightGrain(grain, last).y).toBeLessThan(0)
  })

  it('should end as a check on a disc', () => {
    expect(getDisc(0).opacity).toBe(0)
    expect(getDisc(LANDED).opacity).toBe(1)
    expect(getDisc(LIGHT_END).scale).toBeCloseTo(1)
    expect(getCheck(LANDED)).toBe(0)
    expect(getCheck(LIGHT_END)).toBe(1)
    expect(getGlow(LIGHT_END)).toBe(0)
  })

  it('should be short', () => {
    expect(LANDED).toBeLessThan(1000)
    expect(LIGHT_END).toBeLessThan(1600)
  })
})
