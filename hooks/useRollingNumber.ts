import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'react-native-reanimated'

const DURATION = 700

type Options = {
  /** Where it starts from the first time. Without it, it is just there */
  from?: number
  /** Keeps the last number, e.g. while nobody can see it change */
  waits?: boolean
  /** Milliseconds before it starts to move */
  delay?: number
}

/** Goes from the last number to the new one, so a change can be seen */
function useRollingNumber(
  value: number,
  { from = value, waits = false, delay = 0 }: Options = {}
) {
  const reducedMotion = useReducedMotion()
  const [shown, setShown] = useState(from)
  const current = useRef(from)

  useEffect(() => {
    const first = current.current
    if (first === value || waits) return
    if (reducedMotion) {
      current.current = value
      return
    }
    let start: number | null = null
    let frame = requestAnimationFrame(step)

    function step(now: number) {
      start ??= now + delay
      const progress = Math.min(Math.max((now - start) / DURATION, 0), 1)
      const eased = 1 - (1 - progress) ** 4
      current.current =
        progress < 1 ? Math.round(first + (value - first) * eased) : value
      setShown(current.current)
      if (progress < 1) frame = requestAnimationFrame(step)
    }

    return () => cancelAnimationFrame(frame)
  }, [value, waits, delay, reducedMotion])

  return reducedMotion ? value : shown
}

export default useRollingNumber
