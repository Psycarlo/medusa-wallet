import {
  allowScreenCaptureAsync,
  preventScreenCaptureAsync
} from 'expo-screen-capture'
import { useEffect, useId, useState } from 'react'

/**
 * Keeps the screen out of screenshots, recordings and the list of open apps.
 * It takes a moment, so a secret can only be shown when this is `true`.
 */
export default function useSecretScreen() {
  // One for each screen: leaving one must not uncover another
  const key = useId()
  const [isProtected, setIsProtected] = useState(false)

  useEffect(() => {
    let isMounted = true
    // Where it is not possible the user still needs to see the words
    preventScreenCaptureAsync(key)
      .catch(() => {})
      .then(() => isMounted && setIsProtected(true))

    return () => {
      isMounted = false
      allowScreenCaptureAsync(key).catch(() => {})
    }
  }, [key])

  return isProtected
}
