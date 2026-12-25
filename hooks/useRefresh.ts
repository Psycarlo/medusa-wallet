import { useState } from 'react'

import { refreshPayments } from '@/api/queryClient'

/**
 * Pull to refresh. Only turns when the user pulls: the lists also refresh by
 * themselves, and that must not move anything.
 */
function useRefresh() {
  const [refreshing, setRefreshing] = useState(false)

  function handleRefresh() {
    setRefreshing(true)
    refreshPayments().finally(() => setRefreshing(false))
  }

  return { refreshing, handleRefresh }
}

export default useRefresh
