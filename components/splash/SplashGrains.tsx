import { type SharedValue, useDerivedValue } from 'react-native-reanimated'

import MGrains from '@/components/MGrains'
import {
  createGrains,
  getGrain,
  getJellyfish,
  type Stage
} from '@/utils/splash/grains'

type SplashGrainsProps = {
  /** Milliseconds since the first frame */
  time: SharedValue<number>
  stage: Stage
}

/** Plankton, jellyfish and word */
export default function SplashGrains({ time, stage }: SplashGrainsProps) {
  const jellyfish = useDerivedValue(() => getJellyfish(time.get(), stage))

  return (
    <MGrains
      stage={stage}
      frame={jellyfish}
      createGrains={createGrains}
      getGrain={getGrain}
    />
  )
}
