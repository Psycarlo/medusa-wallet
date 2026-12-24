import { onlineManager } from '@tanstack/react-query'
import { useSyncExternalStore } from 'react'

function subscribe(listener: () => void) {
  return onlineManager.subscribe(listener)
}

function isOnline() {
  return onlineManager.isOnline()
}

function useOnline() {
  return useSyncExternalStore(subscribe, isOnline)
}

export default useOnline
