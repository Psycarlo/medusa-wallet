/**
 * Turns the logo and the word "Medusa" into the grains of the splash.
 *
 *   node scripts/sampleSplash.mjs
 *
 * Writes `config/splash.json`, which is committed: the app only reads it. Run
 * it again after changing the logo or `WORDMARK` in `config/splash.ts`. The
 * same input always gives the same grains.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { inflateSync } from 'node:zlib'

const LOGO = 'assets/images/medusa-logo-large.png'
const WORDMARK_FILE = 'config/splash.ts'
const OUTPUT = 'config/splash.json'

/** Grains that leave the jellyfish to write the word, and the ones that stay */
const SHED = 1300
const STAY = 700
/** Units of the output for the height of the logo and the width of the word */
const UNITS = 1000
const TONES = 100
const CURVE_STEPS = 8

let state = 7
function random() {
  state = (state + 0x6d2b79f5) | 0
  let value = Math.imul(state ^ (state >>> 15), 1 | state)
  value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value
  return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296
}

/** 8 bit RGBA, not interlaced: what every export of the logo is */
function readPng(path) {
  const file = readFileSync(path)
  const chunks = []
  let header
  for (let at = 8; at < file.length;) {
    const length = file.readUInt32BE(at)
    const type = file.toString('ascii', at + 4, at + 8)
    const data = file.subarray(at + 8, at + 8 + length)
    if (type === 'IHDR') header = data
    if (type === 'IDAT') chunks.push(data)
    at += length + 12
  }
  const width = header.readUInt32BE(0)
  const height = header.readUInt32BE(4)
  if (header[8] !== 8 || header[9] !== 6 || header[12] !== 0)
    throw new Error('The logo has to be an RGBA png of 8 bits, not interlaced')

  const raw = inflateSync(Buffer.concat(chunks))
  const stride = width * 4
  const pixels = Buffer.alloc(stride * height)
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)]
    for (let x = 0; x < stride; x++) {
      const left = x >= 4 ? pixels[y * stride + x - 4] : 0
      const up = y > 0 ? pixels[(y - 1) * stride + x] : 0
      const corner = x >= 4 && y > 0 ? pixels[(y - 1) * stride + x - 4] : 0
      const value = raw[y * (stride + 1) + 1 + x]
      const guess = [
        0,
        left,
        up,
        Math.floor((left + up) / 2),
        paeth(left, up, corner)
      ][filter]
      pixels[y * stride + x] = value + guess
    }
  }
  return { width, height, pixels }
}

function paeth(left, up, corner) {
  const estimate = left + up - corner
  const distances = [left, up, corner].map((value) =>
    Math.abs(estimate - value)
  )
  const [toLeft, toUp, toCorner] = distances
  if (toLeft <= toUp && toLeft <= toCorner) return left
  return toUp <= toCorner ? up : corner
}

/** Tries for each grain. The one far from the others wins, so none pile up */
const CANDIDATES = 8

function getDistance(points, { x, y }) {
  return points.reduce(
    (nearest, point) =>
      Math.min(nearest, (point.x - x) ** 2 + (point.y - y) ** 2),
    Infinity
  )
}

/** Points over the logo, more where it is more solid */
function sampleLogo(count) {
  const { width, height, pixels } = readPng(LOGO)

  function getCandidate() {
    for (;;) {
      const x = random() * width
      const y = random() * height
      const at = (Math.floor(y) * width + Math.floor(x)) * 4
      if (random() > pixels[at + 3] / 255) continue
      const light =
        pixels[at] * 0.3 + pixels[at + 1] * 0.59 + pixels[at + 2] * 0.11
      return { x, y, light }
    }
  }

  const points = []
  while (points.length < count) {
    let best = getCandidate()
    let bestDistance = getDistance(points, best)
    for (let index = 1; index < CANDIDATES; index++) {
      const candidate = getCandidate()
      const distance = getDistance(points, candidate)
      if (distance <= bestDistance) continue
      best = candidate
      bestDistance = distance
    }
    points.push(best)
  }

  const xs = points.map(({ x }) => x)
  const ys = points.map(({ y }) => y)
  const lights = points.map(({ light }) => light).sort((a, b) => a - b)
  const [left, right] = [Math.min(...xs), Math.max(...xs)]
  const [top, bottom] = [Math.min(...ys), Math.max(...ys)]
  // Without the extremes, so the letter in the logo can be told apart
  const dark = lights[Math.floor(count * 0.1)]
  const bright = lights[Math.floor(count * 0.9)]
  const getTone = (light) =>
    Math.min(Math.max((light - dark) / (bright - dark), 0), 1)
  const size = bottom - top
  return points.map(({ x, y, light }) => ({
    x: Math.round(((x - (left + right) / 2) / size) * UNITS),
    y: Math.round(((y - (top + bottom) / 2) / size) * UNITS),
    tone: Math.round(getTone(light) * TONES)
  }))
}

/** Outlines of a path with absolute M, L, Q and Z, curves as short lines */
function getContours(path) {
  const contours = []
  let x = 0
  let y = 0
  for (const [, command, args] of path.matchAll(/([MLQZ])([^MLQZ]*)/g)) {
    const values = (args.match(/-?[\d.]+/g) ?? []).map(Number)
    if (command === 'M') contours.push([])
    if (command === 'Q') {
      const [cx, cy, toX, toY] = values
      for (let step = 1; step <= CURVE_STEPS; step++) {
        const t = step / CURVE_STEPS
        const u = 1 - t
        contours.at(-1).push({
          x: u * u * x + 2 * u * t * cx + t * t * toX,
          y: u * u * y + 2 * u * t * cy + t * t * toY
        })
      }
    } else if (command !== 'Z')
      contours.at(-1).push({ x: values[0], y: values[1] })
    if (command !== 'Z') [x, y] = values.slice(-2)
  }
  return contours
}

/** Whether a point is inside, with the nonzero rule that fonts use */
function isInside(contours, x, y) {
  let winding = 0
  for (const contour of contours)
    for (const [index, from] of contour.entries()) {
      const to = contour[(index + 1) % contour.length]
      if (from.y <= y === to.y <= y) continue
      const crossing =
        from.x + ((y - from.y) / (to.y - from.y)) * (to.x - from.x)
      if (crossing > x) winding += to.y > from.y ? 1 : -1
    }
  return winding !== 0
}

/** Points inside the letters. A grid with some noise, so none is left empty */
function sampleWord(count) {
  const source = readFileSync(WORDMARK_FILE, 'utf8')
  const path = /path:\s*'([^']+)'/.exec(source)[1]
  const width = Number(/width: ([\d.]+)/.exec(source)[1])
  const height = Number(/height: ([\d.]+)/.exec(source)[1])
  const contours = getContours(path)

  function fill(step) {
    const points = []
    for (let y = step / 2; y < height; y += step)
      for (let x = step / 2; x < width; x += step) {
        const point = {
          x: x + (random() - 0.5) * step * 0.8,
          y: y + (random() - 0.5) * step * 0.8
        }
        if (isInside(contours, point.x, point.y)) points.push(point)
      }
    return points
  }

  let step = 5
  let points = fill(step)
  while (points.length < count) {
    step *= 0.97
    points = fill(step)
  }
  while (points.length > count)
    points.splice(Math.floor(random() * points.length), 1)

  return points.map(({ x, y }) => ({
    x: Math.round((x / width) * UNITS),
    y: Math.round((y / width) * UNITS)
  }))
}

/** From left to right, more or less, so the grains do not all cross */
function sortByX(points, noise) {
  return points
    .map((point) => ({ point, key: point.x + (random() - 0.5) * noise }))
    .sort((a, b) => a.key - b.key)
    .map(({ point }) => point)
}

const jellyfish = sampleLogo(SHED + STAY)
const seats = sortByX(jellyfish.slice(0, SHED), 300)
const places = sortByX(sampleWord(SHED), 200)

writeFileSync(
  OUTPUT,
  `${JSON.stringify({
    // x, y and tone in the jellyfish, x and y in the word
    shed: seats.flatMap(({ x, y, tone }, index) => [
      x,
      y,
      tone,
      places[index].x,
      places[index].y
    ]),
    // x, y and tone in the jellyfish
    stay: jellyfish.slice(SHED).flatMap(({ x, y, tone }) => [x, y, tone])
  })}\n`
)
