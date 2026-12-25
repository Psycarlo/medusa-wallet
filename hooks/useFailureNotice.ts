import { useSettingsStore } from '@/store/settings'
import toast from '@/utils/toast'

import useAmounts from './useAmounts'
import useT from './useT'

const DURATION = 10_000

/** Says that a payment failed when its screen is not there any more */
function useFailureNotice() {
  const t = useT()
  const amounts = useAmounts()
  const hideAmounts = useSettingsStore((state) => state.hideAmounts)

  return (sats: number) => {
    toast.error(
      hideAmounts
        ? t('paymentFailed')
        : t('paymentOfFailed', { amount: amounts.withUnit(sats) }),
      { description: t('paymentFailedDescription'), duration: DURATION }
    )
  }
}

export default useFailureNotice
