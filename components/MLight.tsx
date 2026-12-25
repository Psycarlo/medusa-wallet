import { Canvas, Circle, RadialGradient, vec } from '@shopify/react-native-skia'
import { useState } from 'react'
import { StyleSheet } from 'react-native'
import { useDerivedValue } from 'react-native-reanimated'

import { type Light, useLightStore } from '@/store/light'
import { Colors } from '@/styles'
import {
  createLight,
  DISC_SIZE,
  getGlow,
  getLightFrame,
  getLightGrain
} from '@/utils/light'

import MGrains from './MGrains'

const GLOW_RADIUS = DISC_SIZE * 1.25
const GLOW_OPACITY = 0.4

function LightCanvas({ time, way, width, height, center }: Light) {
  const [stage] = useState({ way, width, height, center })
  const frame = useDerivedValue(() => getLightFrame(time.get(), stage))
  const glow = useDerivedValue(() => getGlow(time.get()) * GLOW_OPACITY)

  return (
    <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
      <Circle
        cx={center.x}
        cy={center.y}
        r={GLOW_RADIUS}
        opacity={glow}
        blendMode="plus"
      >
        <RadialGradient
          c={vec(center.x, center.y)}
          r={GLOW_RADIUS}
          colors={[Colors.bitcoin, Colors.transparent]}
        />
      </Circle>
      <MGrains
        stage={stage}
        frame={frame}
        createGrains={createLight}
        getGrain={getLightGrain}
      />
    </Canvas>
  )
}

/**
 * The light of the money that arrives and leaves (see `utils/light.ts`). Over
 * the whole app, because it comes from the edges of the screen and goes out of
 * them. `MResult` says when and where.
 */
export default function MLight() {
  const light = useLightStore((state) => state.light)
  if (!light) return null

  const { x, y } = light.center
  return <LightCanvas key={`${light.way}-${x}-${y}`} {...light} />
}
