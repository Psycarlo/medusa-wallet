import { toast } from 'sonner-native'

import { useSettingsStore } from '@/store/settings'
import haptics from '@/utils/haptics'

import useAmounts from './useAmounts'
import useT from './useT'

const DURATION = 10_000

/** Says that a payment failed when its screen is not there any more */
function useFailureNotice() {
  const t = useT()
  const amounts = useAmounts()
  const hideAmounts = useSettingsStore((state) => state.hideAmounts)

  return (sats: number) => {
    haptics.error()
    toast.error(
      hideAmounts
        ? t('paymentFailed')
        : t('paymentOfFailed', { amount: amounts.withUnit(sats) }),
      { description: t('paymentFailedDescription'), duration: DURATION }
    )
  }
}

export default useFailureNotice
