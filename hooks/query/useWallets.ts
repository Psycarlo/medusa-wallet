import type { Wallet } from '@/types/wallet'

import useUser from './useUser'

const NO_WALLETS: Wallet[] = []

/** Oldest first: the first one is the default wallet */
function useWallets() {
  const { data } = useUser()
  return data?.wallets ?? NO_WALLETS
}

export default useWallets
