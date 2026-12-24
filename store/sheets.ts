import { create } from 'zustand'

type SheetsState = {
  /** Bottom sheets that are open now. Not saved */
  open: number
}

const useSheetsStore = create<SheetsState>()(() => ({ open: 0 }))

/** Returns what to do when the sheet closes */
function countOpenSheet() {
  useSheetsStore.setState(({ open }) => ({ open: open + 1 }))
  return () => useSheetsStore.setState(({ open }) => ({ open: open - 1 }))
}

export { countOpenSheet, useSheetsStore }
