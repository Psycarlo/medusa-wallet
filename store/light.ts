import type { SharedValue } from 'react-native-reanimated'
import { create } from 'zustand'

import type { LightStage } from '@/utils/light'

type Light = LightStage & {
  /** Milliseconds since it began. Who asked for the light moves it */
  time: SharedValue<number>
}

type LightState = {
  /** What `MLight` draws now. Not saved */
  light: Light | null
}

const useLightStore = create<LightState>()(() => ({ light: null }))

/** Returns what to do when it is over, or when nobody can see it any more */
function playLight(light: Light) {
  useLightStore.setState({ light })
  return () =>
    useLightStore.setState((state) =>
      state.light === light ? { light: null } : state
    )
}

export { type Light, playLight, useLightStore }
