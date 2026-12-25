import { useEffect, useState } from 'react'

/** `value` once it stops changing for `delay` milliseconds */
function useDebounced<T>(value: T, delay = 300) {
  const [settled, setSettled] = useState(value)

  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])

  return settled
}

export default useDebounced
