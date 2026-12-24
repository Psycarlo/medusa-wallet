import { useLocalSearchParams } from 'expo-router'

import MAmount from '@/components/MAmount'
import MCard from '@/components/MCard'
import MCopyRow from '@/components/MCopyRow'
import MDetail from '@/components/MDetail'
import MEmptyState from '@/components/MEmptyState'
import MFiat from '@/components/MFiat'
import MResult from '@/components/MResult'
import MSpinner from '@/components/MSpinner'
import PayMessage from '@/components/pay/PayMessage'
import useHistoricalPrice from '@/hooks/query/useHistoricalPrice'
import useTransaction from '@/hooks/query/useTransaction'
import useWallets from '@/hooks/query/useWallets'
import useAmounts from '@/hooks/useAmounts'
import useFormat from '@/hooks/useFormat'
import useT from '@/hooks/useT'
import MScreen from '@/layouts/MScreen'
import MStack from '@/layouts/MStack'
import type { TranslationKey } from '@/locales'
import type { Transaction } from '@/types/transaction'
import { getErrorKey } from '@/utils/errors'

function getTitle({ state, type }: Transaction): TranslationKey {
  if (state === 'pending') return type === 'in' ? 'notPaidYet' : 'onItsWay'
  if (state === 'failed') return 'paymentFailed'
  return type === 'in' ? 'received' : 'sent'
}

const TONES = {
  pending: 'pending',
  success: 'success',
  failed: 'danger'
} as const

function Details({ transaction }: { transaction: Transaction }) {
  const t = useT()
  const format = useFormat()
  const amounts = useAmounts()
  const wallets = useWallets()
  const price = useHistoricalPrice(transaction.timestamp)

  const { type, state, sats, fee, note, timestamp, walletId } = transaction
  const walletName = wallets.find(({ id }) => id === walletId)?.name
  const failed = state === 'failed'

  return (
    <MStack gap="lg">
      <MResult
        tone={TONES[state]}
        title={t(getTitle(transaction))}
        description={failed ? t('paymentFailedDescription') : undefined}
      >
        <MStack center gap="none">
          <MAmount
            sats={sats}
            // Nothing left the wallet
            sign={failed ? undefined : type === 'in' ? '+' : '-'}
            size="display"
            weight="bold"
          />
          <MFiat sats={sats} size="title" />
        </MStack>
      </MResult>
      {transaction.successAction && (
        <PayMessage {...transaction.successAction} />
      )}
      <MCard list>
        {!!note && (
          <MDetail label={t('note')} lines={6}>
            {note}
          </MDetail>
        )}
        <MDetail label={t('date')}>{format.dateTime(timestamp)}</MDetail>
        {!!walletName && <MDetail label={t('wallet')}>{walletName}</MDetail>}
        {type === 'out' && !failed && (
          <MDetail label={t('fee')}>{amounts.withUnit(fee)}</MDetail>
        )}
        {!!price && (
          <MDetail label={t('valueThatDay')}>
            {amounts.fiatAt(sats, price)}
          </MDetail>
        )}
      </MCard>
      <MCard list>
        <MCopyRow label={t('invoice')} value={transaction.bolt11} />
        <MCopyRow label={t('paymentHash')} value={transaction.id} />
        {transaction.preimage && (
          <MCopyRow label={t('preimage')} value={transaction.preimage} />
        )}
      </MCard>
    </MStack>
  )
}

export default function TransactionScreen() {
  const t = useT()
  const params = useLocalSearchParams<{
    id: string
    type: Transaction['type']
    walletId: string
  }>()
  const transaction = useTransaction(params)

  if (transaction.data)
    return (
      <MScreen>
        <Details transaction={transaction.data} />
      </MScreen>
    )

  return (
    <MScreen>
      {transaction.isError ? (
        <MEmptyState
          icon="wifiOff"
          title={t('paymentsNotLoaded')}
          description={t(getErrorKey(transaction.error))}
          action={{ text: t('tryAgain'), onPress: () => transaction.refetch() }}
        />
      ) : (
        <MSpinner size="large" />
      )}
    </MScreen>
  )
}
