import { useEffect, useState } from 'react'

/** Turns `true` when `time` arrives, in Unix milliseconds. Never for `null` */
export default function useIsPast(time: number | null) {
  const [passed, setPassed] = useState<number | null>(null)
  const isPast = time !== null && passed === time

  useEffect(() => {
    if (time === null || isPast) return
    const timeout = setTimeout(() => setPassed(time), time - Date.now())
    return () => clearTimeout(timeout)
  }, [time, isPast])

  return isPast
}
