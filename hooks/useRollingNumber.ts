import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'react-native-reanimated'

const DURATION = 600

/** Goes from the last number to the new one, so a change can be seen */
function useRollingNumber(value: number) {
  const reducedMotion = useReducedMotion()
  const [shown, setShown] = useState(value)
  const current = useRef(value)

  useEffect(() => {
    const from = current.current
    if (from === value) return
    if (reducedMotion) {
      current.current = value
      return
    }
    let start: number | null = null
    let frame = requestAnimationFrame(step)

    function step(now: number) {
      start ??= now
      const progress = Math.min((now - start) / DURATION, 1)
      const eased = 1 - (1 - progress) ** 4
      current.current =
        progress < 1 ? Math.round(from + (value - from) * eased) : value
      setShown(current.current)
      if (progress < 1) frame = requestAnimationFrame(step)
    }

    return () => cancelAnimationFrame(frame)
  }, [value, reducedMotion])

  return reducedMotion ? value : shown
}

export default useRollingNumber
