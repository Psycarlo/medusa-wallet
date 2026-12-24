import { create } from 'zustand'

type SwapServerState = {
  /** The last step of the running swap failed, and it is being tried again */
  failing: boolean
  /** Most sats it takes over Lightning, once it refused more */
  maxReceive: number | null
  setFailing: (failing: boolean) => void
  setMaxReceive: (maxReceive: number) => void
}

/** What was learned about the swap server since the app was opened */
const useSwapServerStore = create<SwapServerState>()((set) => ({
  failing: false,
  maxReceive: null,
  setFailing: (failing) => set({ failing }),
  setMaxReceive: (maxReceive) => set({ maxReceive })
}))

export { useSwapServerStore }
