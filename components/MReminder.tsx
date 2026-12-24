import { useRouter } from 'expo-router'
import { useState } from 'react'

import useWallets from '@/hooks/query/useWallets'
import useAmounts from '@/hooks/useAmounts'
import useT from '@/hooks/useT'
import { useSettingsStore } from '@/store/settings'

import MNotice from './MNotice'

/**
 * Suggests moving sats on-chain when a wallet has more than what the user
 * wants to keep in it. Hidden until the app is opened again when dismissed.
 */
export default function MReminder() {
  const t = useT()
  const router = useRouter()
  const amounts = useAmounts()
  const wallets = useWallets()
  const limit = useSettingsStore((state) => state.balanceReminder)
  const [dismissed, setDismissed] = useState(false)

  const wallet = [...wallets]
    .sort((a, b) => b.balance - a.balance)
    .find(({ balance }) => limit !== null && balance > limit)
  if (!wallet || limit === null || dismissed) return null

  return (
    <MNotice
      icon="bell"
      title={t('reminderTitle', { amount: amounts.balance(limit) })}
      text={t('reminderText', { name: wallet.name })}
      action={{
        text: t('moveOnchain'),
        onPress: () =>
          router.navigate({
            pathname: '/swap/new',
            params: {
              direction: 'toOnchain',
              walletId: wallet.id,
              amount: String(Math.floor(wallet.balance - limit))
            }
          })
      }}
      dismiss={{ label: t('dismiss'), onPress: () => setDismissed(true) }}
    />
  )
}
