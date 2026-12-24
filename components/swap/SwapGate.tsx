import { useState } from 'react'
import { toast } from 'sonner-native'

import MEmptyState from '@/components/MEmptyState'
import MSpinner from '@/components/MSpinner'
import useAccountId from '@/hooks/useAccountId'
import useDeviceAuth from '@/hooks/useDeviceAuth'
import useT from '@/hooks/useT'
import MScreen from '@/layouts/MScreen'
import { useSwapsStore } from '@/store/swaps'

type SwapGateProps = {
  /** The children are a whole screen */
  asScreen?: boolean
  children: React.ReactNode
}

/**
 * The swap wallet belongs to the phone and not to the account, so its sats are
 * still there after signing out. Somebody who signs in with another account
 * has to unlock the phone before using them.
 */
export default function SwapGate({
  asScreen = false,
  children
}: SwapGateProps) {
  const t = useT()
  const accountId = useAccountId()
  const authenticate = useDeviceAuth()
  const wallet = useSwapsStore((state) => state.wallet)
  const setWallet = useSwapsStore((state) => state.setWallet)
  const [asking, setAsking] = useState(false)

  if (!wallet || wallet.ownerId === accountId) return children
  async function handleUnlock(ownerId: string) {
    if (!wallet) return
    setAsking(true)
    const result = await authenticate()
    setAsking(false)
    if (result === 'accepted') setWallet({ ...wallet, ownerId })
    if (result === 'noLock') toast.error(t('swap.gate.noLock'))
  }

  const locked = accountId ? (
    <MEmptyState
      icon="lock"
      title={t('swap.gate.title')}
      description={t('swap.gate.description')}
      action={{
        text: t('swap.gate.unlock'),
        loading: asking,
        onPress: () => handleUnlock(accountId)
      }}
    />
  ) : (
    <MSpinner size="large" />
  )

  return asScreen ? <MScreen leave="close">{locked}</MScreen> : locked
}
