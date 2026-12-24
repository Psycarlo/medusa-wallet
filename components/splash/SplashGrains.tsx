import {
  Atlas,
  type SkColor,
  Skia,
  type SkRSXform,
  TileMode,
  useColorBuffer,
  useRSXformBuffer,
  vec
} from '@shopify/react-native-skia'
import { useState } from 'react'
import { type SharedValue, useDerivedValue } from 'react-native-reanimated'

import {
  createGrains,
  getGrainLight,
  getGrainPosition,
  getJellyfish,
  type Stage
} from '@/utils/splash/grains'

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

type SplashGrainsProps = {
  /** Milliseconds since the first frame */
  time: SharedValue<number>
  stage: Stage
}

/** Plankton, jellyfish and word, as one image stamped thousands of times */
export default function SplashGrains({ time, stage }: SplashGrainsProps) {
  // The buffers below would start again if these were others
  const [{ grains, sprite, sprites }] = useState(() => {
    const items = createGrains(stage)
    const rect = Skia.XYWHRect(0, 0, SPRITE_SIZE, SPRITE_SIZE)
    return {
      grains: items,
      sprite: createSprite(),
      sprites: items.map(() => rect)
    }
  })

  const jellyfish = useDerivedValue(() => getJellyfish(time.get(), stage))

  const transforms = useRSXformBuffer(
    grains.length,
    (transform: SkRSXform, index: number) => {
      'worklet'
      const grain = grains[index]
      const { x, y } = getGrainPosition(grain, jellyfish.get())
      const side = grain.diameter * SPREAD
      transform.set(side / SPRITE_SIZE, 0, x - side / 2, y - side / 2)
    }
  )

  const colors = useColorBuffer(
    grains.length,
    (color: SkColor, index: number) => {
      'worklet'
      const { alpha, heat } = getGrainLight(grains[index], jellyfish.get())
      setHeat(color, heat, alpha)
    }
  )

  return (
    <Atlas
      image={sprite}
      sprites={sprites}
      transforms={transforms}
      colors={colors}
      // Where there are more grains there is more light
      blendMode="plus"
      colorBlendMode="modulate"
    />
  )
}
