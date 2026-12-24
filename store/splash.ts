import { create } from 'zustand'

type SplashState = {
  /** The first screen can be seen. Never goes back until the app is closed */
  gone: boolean
}

type SplashActions = {
  finish: () => void
}

const useSplashStore = create<SplashState & SplashActions>()((set) => ({
  gone: false,
  finish: () => set({ gone: true })
}))

export { useSplashStore }
