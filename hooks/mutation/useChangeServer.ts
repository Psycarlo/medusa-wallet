import { useMutation } from '@tanstack/react-query'

import lnbits from '@/api/lnbits'
import { isSignedIn } from '@/machines/session'
import { useAuthStore } from '@/store/auth'
import { useSettingsStore } from '@/store/settings'
import { endSession } from '@/utils/session'
import { normalizeBaseUrl } from '@/utils/url'

/**
 * Moves the app to another LNbits server, once it answers. Resolves with
 * `false` when it was that one already.
 */
function useChangeServer() {
  return useMutation({
    mutationFn: async (url: string) => {
      const { lnbitsUrl, setLnbitsUrl } = useSettingsStore.getState()
      const newUrl = normalizeBaseUrl(url)
      if (newUrl === lnbitsUrl) return false

      await lnbits.checkServer(newUrl)
      // First, so the new server never gets the token of the old one
      if (isSignedIn(useAuthStore.getState().status)) await endSession()
      setLnbitsUrl(newUrl)
      return true
    }
  })
}

export default useChangeServer
