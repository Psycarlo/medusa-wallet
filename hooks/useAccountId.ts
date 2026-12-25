import { useSettingsStore } from '@/store/settings'
import { getAccountId } from '@/utils/wallet'

import useUser from './query/useUser'

/** Who is signed in, and where. `null` while it is not known */
function useAccountId() {
  const { data: user } = useUser()
  const lnbitsUrl = useSettingsStore((state) => state.lnbitsUrl)
  return user ? getAccountId(user, lnbitsUrl) : null
}

export default useAccountId
