import { useEffect, useState } from 'react'
import { AppState } from 'react-native'

/** `false` only in the background, not behind a system dialog */
function useAppActive() {
  const [active, setActive] = useState(AppState.currentState !== 'background')

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) =>
      setActive(state !== 'background')
    )
    return () => subscription.remove()
  }, [])

  return active
}

export default useAppActive
