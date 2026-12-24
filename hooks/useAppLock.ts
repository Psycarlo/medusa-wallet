import { useEffect, useState } from 'react'
import { AppState } from 'react-native'

import { isPinEnabled } from '@/machines/appLock'
import { shouldLockAfterBackground } from '@/machines/session'
import {
  getLastBackgroundTimestamp,
  setLastBackgroundTimestamp
} from '@/storage/mmkv'
import { useAuthStore } from '@/store/auth'
import { useSettingsStore } from '@/store/settings'

function lockWhenNeeded() {
  if (isPinEnabled(useSettingsStore.getState().appLock))
    useAuthStore.getState().lock()
}

/** Called before the first render, so a locked wallet is never drawn */
function lockOnStart() {
  lockWhenNeeded()
}

/**
 * Locks the app when it comes back after LOCK_TIME or more. The root layout
 * follows the session status, so there is nowhere to navigate from here.
 *
 * Returns whether the content must be covered, e.g. in the app switcher.
 */
function useAppLock() {
  const [covered, setCovered] = useState(false)

  useEffect(() => {
    let previous = AppState.currentState

    const subscription = AppState.addEventListener('change', (next) => {
      const cameBack = previous === 'background' && next === 'active'
      previous = next

      if (next === 'background') setLastBackgroundTimestamp(Date.now())
      if (cameBack) {
        const elapsed = Date.now() - (getLastBackgroundTimestamp() ?? 0)
        const { status } = useAuthStore.getState()
        if (shouldLockAfterBackground(status, elapsed)) lockWhenNeeded()
      }

      setCovered(next !== 'active')
    })
    return () => subscription.remove()
  }, [])

  return covered
}

export { lockOnStart }
export default useAppLock
