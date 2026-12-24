import { useRouter } from 'expo-router'

import MNotice from '@/components/MNotice'
import useSwapBalance from '@/hooks/query/useSwapBalance'
import useAmounts from '@/hooks/useAmounts'
import useT from '@/hooks/useT'
import { useSwapsStore } from '@/store/swaps'
import { MIN_ONCHAIN_PAYOUT } from '@/swaps/limits'

import SwapStray from './SwapStray'

/** Sats that no swap is using: of a cancelled one, or that arrived too late */
export default function SwapPhone() {
  const t = useT()
  const router = useRouter()
  const amounts = useAmounts()
  const { data } = useSwapBalance()
  const backedUp = useSwapsStore((state) => !!state.wallet?.backedUp)

  const { held = 0, deposited = 0, arriving = 0 } = data ?? {}

  return (
    <>
      {held >= MIN_ONCHAIN_PAYOUT && (
        <MNotice
          icon="coins"
          title={t('swap.phone.notice', { amount: amounts.balance(held) })}
          text={t('swap.phone.description')}
          action={{
            text: t('swap.phone.move'),
            onPress: () =>
              router.navigate({
                pathname: '/swap/new',
                params: { source: 'phone', direction: 'toLightning' }
              })
          }}
        />
      )}
      {deposited >= MIN_ONCHAIN_PAYOUT && <SwapStray sats={deposited} />}
      {arriving > 0 && (
        <MNotice
          icon="clock"
          title={t('swap.deposit.seen', { amount: amounts.balance(arriving) })}
          text={t('swap.stray.arriving')}
        />
      )}
      {!backedUp && held + deposited + arriving > 0 && (
        <MNotice
          icon="keyRound"
          title={t('swap.backup.title')}
          text={t('swap.backup.notice')}
          action={{
            text: t('swap.backup.save'),
            onPress: () => router.navigate('/swap/phrase')
          }}
        />
      )}
    </>
  )
}
