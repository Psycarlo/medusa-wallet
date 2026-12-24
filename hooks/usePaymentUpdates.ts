import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useEffectEvent } from 'react'
import { toast } from 'sonner-native'

import lnbits from '@/api/lnbits'
import { isPaymentOnScreen, refreshPayments } from '@/api/queryClient'
import { openWalletSocket, type PaymentUpdate } from '@/api/walletSocket'
import { useSettingsStore } from '@/store/settings'
import haptics from '@/utils/haptics'
import { announceReceived } from '@/utils/receivedPayments'

import useWallets from './query/useWallets'
import useAmounts from './useAmounts'
import useAppActive from './useAppActive'
import useT from './useT'

/**
 * Live payments of every wallet, for the whole app. Closed in the background,
 * where the system would drop the connections without telling.
 */
function usePaymentUpdates() {
  const t = useT()
  const queryClient = useQueryClient()
  const active = useAppActive()
  const amounts = useAmounts()
  const hideAmounts = useSettingsStore((state) => state.hideAmounts)
  // A text, so new balances do not close and open every connection
  const inkeys = useWallets()
    .map(({ inkey }) => inkey)
    .join(',')

  const handlePayment = useEffectEvent(
    (inkey: string, { paymentHash, type, sats, state }: PaymentUpdate) => {
      const isOnScreen = isPaymentOnScreen(paymentHash)
      queryClient.setQueryData(['payment', paymentHash], state)
      refreshPayments()

      // The screen that waits for this payment has its own way to say it
      if (type !== 'in' || state !== 'success' || isOnScreen) return
      haptics.success()
      if (announceReceived({ sats, inkey })) return
      toast.success(
        hideAmounts ? t('paymentReceived') : `+${amounts.withUnit(sats)}`
      )
    }
  )

  useEffect(() => {
    if (!active || !inkeys) return
    // Anything could have happened while there was no connection
    refreshPayments()

    const closeSockets = inkeys.split(',').map((inkey) =>
      openWalletSocket(lnbits.getWalletSocketUrl(inkey), {
        onPayment: (payment) => handlePayment(inkey, payment),
        onReconnect: refreshPayments
      })
    )

    return () => {
      for (const close of closeSockets) close()
    }
  }, [active, inkeys])
}

export default usePaymentUpdates
