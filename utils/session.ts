import { queryClient } from '@/api/queryClient'
import { queryPersister } from '@/storage/query'
import { useAuthStore } from '@/store/auth'
import { useSettingsStore } from '@/store/settings'

/**
 * Ends the session and removes what belongs to it: token, PIN and server
 * data. The root layout leaves the screens of the session by itself. Swaps
 * and their wallet stay, because they can still hold sats.
 */
async function endSession() {
  const { signOut, removePin } = useAuthStore.getState()

  // What can be done at once goes first: the app may be closed right after
  signOut()
  useSettingsStore.getState().updateAppLock('PIN_REMOVED')
  const cancelled = queryClient.cancelQueries()
  queryClient.clear()
  await Promise.all([queryPersister.removeClient(), removePin(), cancelled])
}

export { endSession }
