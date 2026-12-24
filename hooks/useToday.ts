import { useSyncExternalStore } from 'react'
import { AppState } from 'react-native'

function subscribe(onChange: () => void) {
  const subscription = AppState.addEventListener('change', onChange)
  return () => subscription.remove()
}

function getToday() {
  return new Date().setHours(0, 0, 0, 0)
}

/** When the day started. Changes when the app comes back on another day */
function useToday() {
  return useSyncExternalStore(subscribe, getToday)
}

export default useToday
