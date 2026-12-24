import { create } from 'zustand'

type LinkState = {
  /**
   * Payment opened from another app. Waits here until somebody signed in and
   * unlocked can see it.
   */
  destination: string | null
}

type LinkActions = {
  open: (destination: string) => void
  clear: () => void
}

const useLinkStore = create<LinkState & LinkActions>()((set) => ({
  destination: null,
  open: (destination) => set({ destination }),
  clear: () => set({ destination: null })
}))

export { useLinkStore }
