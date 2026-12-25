import { Linking } from 'react-native'

import MAmount from '@/components/MAmount'
import MButton from '@/components/MButton'
import MCard from '@/components/MCard'
import MCopyRow from '@/components/MCopyRow'
import MDetail from '@/components/MDetail'
import MFiat from '@/components/MFiat'
import MResult from '@/components/MResult'
import { ARK_SERVER } from '@/config/swaps'
import useTransaction from '@/hooks/query/useTransaction'
import useWallets from '@/hooks/query/useWallets'
import useAmounts from '@/hooks/useAmounts'
import useFormat from '@/hooks/useFormat'
import useIsPast from '@/hooks/useIsPast'
import useT from '@/hooks/useT'
import MStack from '@/layouts/MStack'
import { getSwapFees, getSwapSats, type Swap } from '@/machines/swap'
import { getCancelReason } from '@/utils/swap'

/** A transaction is news for about as long as it takes to confirm */
const CONFIRMING_TIME = 60 * 60 * 1000

/** What LNbits paid to reach the phone. Only LNbits knows it */
function LightningFee({ swap }: { swap: Swap }) {
  const t = useT()
  const amounts = useAmounts()
  const { data: payment } = useTransaction({
    id: swap.invoice?.paymentHash ?? '',
    type: 'out',
    walletId: swap.walletId
  })
  if (!payment) return null

  return (
    <MDetail label={t('swap.quote.lightningFee')}>
      {amounts.withUnit(payment.fee)}
    </MDetail>
  )
}

type SwapResultProps = {
  swap: Swap
  /** It ended while it was on the screen */
  fresh: boolean
}

/** How a swap ended */
export default function SwapResult({ swap, fresh }: SwapResultProps) {
  const t = useT()
  const format = useFormat()
  const amounts = useAmounts()
  const wallets = useWallets()

  const { stage, target, payout, board, finishedAt } = swap
  const isDone = stage === 'done' && !!payout
  const sats = getSwapSats(swap)
  const toAddress = target.type === 'address'
  const walletName = wallets.find(({ id }) => id === swap.walletId)?.name
  const txid = isDone && toAddress ? payout.proof : null
  const { explorer } = ARK_SERVER
  const isConfirmed = useIsPast(
    finishedAt === null ? null : finishedAt + CONFIRMING_TIME
  )

  function getDescription() {
    if (!isDone) return t(getCancelReason(swap))
    return toAddress && !isConfirmed ? t('swap.sentOnchain') : undefined
  }

  return (
    <MStack gap="lg">
      <MResult
        fresh={fresh}
        way={toAddress ? 'out' : 'in'}
        tone={isDone ? 'success' : 'danger'}
        title={isDone ? t('swap.done') : t('swap.cancelled')}
        description={getDescription()}
      >
        {isDone && (
          <MStack center gap="none">
            <MAmount sats={sats} size="display" weight="bold" />
            <MFiat sats={sats} size="title" />
          </MStack>
        )}
      </MResult>
      <MCard list>
        {!isDone && (
          <MDetail label={t('amount')}>{amounts.withUnit(sats)}</MDetail>
        )}
        {isDone && (
          <MDetail label={t('swap.fees')}>
            {amounts.withUnit(getSwapFees(swap))}
          </MDetail>
        )}
        {isDone && swap.invoice && <LightningFee swap={swap} />}
        {!!walletName && <MDetail label={t('wallet')}>{walletName}</MDetail>}
        {finishedAt !== null && (
          <MDetail label={t('date')}>{format.dateTime(finishedAt)}</MDetail>
        )}
      </MCard>
      {isDone && (
        <MCard list>
          {toAddress && (
            <MCopyRow label={t('swap.toAddress')} value={target.address} full />
          )}
          {txid && <MCopyRow label={t('swap.transaction')} value={txid} />}
          {board?.sent && (
            <MCopyRow
              label={t('swap.depositTransaction')}
              value={board.sent.txid}
            />
          )}
        </MCard>
      )}
      {txid && explorer && (
        <MButton
          text={t('swap.openExplorer')}
          icon="externalLink"
          variant="secondary"
          onPress={() => Linking.openURL(`${explorer}${txid}`)}
        />
      )}
    </MStack>
  )
}
