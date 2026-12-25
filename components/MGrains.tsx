import {
  BlendMode,
  createPicture,
  Picture,
  type SkColor,
  Skia,
  TileMode,
  vec
} from '@shopify/react-native-skia'
import { useState } from 'react'
import {
  type SharedValue,
  useDerivedValue,
  useSharedValue
} from 'react-native-reanimated'
import { isUIRuntime } from 'react-native-worklets'

import type { LitGrain } from '@/utils/jellyfish'

/** Side of the image of a grain, in pixels */
const SPRITE_SIZE = 16
/** The soft edge of a grain is out of its diameter */
const SPREAD = 1.7

/** A soft white dot, drawn once and stamped with the color of each grain */
function createSprite() {
  const surface = Skia.Surface.Make(SPRITE_SIZE, SPRITE_SIZE)
  if (!surface) return null
  const half = SPRITE_SIZE / 2
  const paint = Skia.Paint()
  paint.setShader(
    Skia.Shader.MakeRadialGradient(
      vec(half, half),
      half,
      [
        Skia.Color('rgba(255, 255, 255, 1)'),
        Skia.Color('rgba(255, 255, 255, 0.55)'),
        Skia.Color('rgba(255, 255, 255, 0)')
      ],
      [0, 0.4, 1],
      TileMode.Clamp
    )
  )
  surface.getCanvas().drawCircle(half, half, half, paint)
  surface.flush()
  return surface.makeImageSnapshot()
}

/** Where and how each grain is stamped, changed in place in every frame */
function createStamps(count: number) {
  'worklet'
  const rect = Skia.XYWHRect(0, 0, SPRITE_SIZE, SPRITE_SIZE)
  const paint = Skia.Paint()
  // Where there are more grains there is more light
  paint.setBlendMode(BlendMode.Plus)
  return {
    paint,
    sprites: Array.from({ length: count }, () => rect),
    transforms: Array.from({ length: count }, () => Skia.RSXform(1, 0, 0, 0)),
    colors: Array.from({ length: count }, () => new Float32Array(4))
  }
}

/** Orange of the brand, from almost dark (0) to almost white (1) */
function setHeat(color: SkColor, heat: number, alpha: number) {
  'worklet'
  const light = Math.min(heat / 0.7, 1)
  const white = Math.max((heat - 0.7) / 0.3, 0) * 0.9
  color[0] = 0.97 * light + (1 - 0.97 * light) * white
  color[1] = 0.58 * light + (1 - 0.58 * light) * white
  color[2] = 0.1 * light + (1 - 0.1 * light) * white
  color[3] = alpha
}

type MGrainsProps<Stage, Grain, Frame> = {
  /** Where they are drawn. Only the first one counts */
  stage: Stage
  /** What all the grains need to know about this moment */
  frame: SharedValue<Frame>
  /** Both are worklets. The second one runs for each grain in each frame */
  createGrains: (stage: Stage) => Grain[]
  getGrain: (grain: Grain, frame: Frame) => LitGrain
}

/**
 * Grains of light inside a `Canvas`, as one image stamped many times. They are
 * made on the UI thread and stay there: sending so many objects from the other
 * one takes longer than a few frames.
 */
export default function MGrains<
  Stage,
  Grain extends { diameter: number },
  Frame
>({ stage, frame, createGrains, getGrain }: MGrainsProps<Stage, Grain, Frame>) {
  const [sprite] = useState(createSprite)
  const made = useSharedValue<{
    grains: Grain[]
    stamps: ReturnType<typeof createStamps>
  } | null>(null)

  const picture = useDerivedValue(() => {
    // The first value of all is asked from the other thread
    if (!isUIRuntime()) return createPicture(() => {})
    if (!made.get()) {
      const created = createGrains(stage)
      made.set({ grains: created, stamps: createStamps(created.length) })
    }
    const { grains, stamps } = made.get()!
    const { paint, sprites, transforms, colors } = stamps

    const now = frame.get()
    for (let index = 0; index < grains.length; index++) {
      const grain = grains[index]
      const { x, y, alpha, heat } = getGrain(grain, now)
      setHeat(colors[index], heat, alpha)
      if (alpha === 0) continue
      const side = grain.diameter * SPREAD
      transforms[index].set(side / SPRITE_SIZE, 0, x - side / 2, y - side / 2)
    }

    return createPicture((canvas) => {
      if (sprite)
        canvas.drawAtlas(
          sprite,
          sprites,
          transforms,
          paint,
          BlendMode.Modulate,
          colors
        )
    })
  })

  return <Picture picture={picture} />
}
