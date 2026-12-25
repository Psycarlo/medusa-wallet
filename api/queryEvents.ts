import { focusManager, onlineManager } from '@tanstack/react-query'
import * as Network from 'expo-network'
import { AppState } from 'react-native'

/** Tells TanStack Query about the connection and the state of the app */
export function connectQueryEvents() {
  onlineManager.setEventListener((setOnline) => {
    const subscription = Network.addNetworkStateListener(({ isConnected }) =>
      setOnline(isConnected !== false)
    )
    return () => subscription.remove()
  })

  focusManager.setEventListener((setFocused) => {
    const subscription = AppState.addEventListener('change', (state) =>
      setFocused(state === 'active')
    )
    return () => subscription.remove()
  })
}
