import { useRef } from 'react'

import MAmount from '@/components/MAmount'
import type { MSheetRef } from '@/components/MBottomSheet'
import MButton from '@/components/MButton'
import MConfirmSheet from '@/components/MConfirmSheet'
import MFiat from '@/components/MFiat'
import MNotice from '@/components/MNotice'
import MText from '@/components/MText'
import useConfirmations from '@/hooks/query/useConfirmations'
import useSwapServer from '@/hooks/query/useSwapServer'
import useAccountId from '@/hooks/useAccountId'
import useAmounts from '@/hooks/useAmounts'
import useFormat from '@/hooks/useFormat'
import useIsPast from '@/hooks/useIsPast'
import useT from '@/hooks/useT'
import MStack from '@/layouts/MStack'
import {
  canCancel,
  canRedirect,
  getDepositSats,
  getSwapSats,
  isDepositEnough,
  type Swap
} from '@/machines/swap'
import { useSwapServerStore } from '@/store/swapServer'
import { updateSwap } from '@/swaps'
import { getReturnDeadline } from '@/utils/swap'

import SwapDeposit from './SwapDeposit'
import SwapProblem from './SwapProblem'
import SwapSteps from './SwapSteps'

/** The steps that only take seconds when everybody answers */
const SLOW_AFTER = 60_000

function useIsSlow({ source, createdAt, payout, failedSends }: Swap) {
  const since = payout?.startedAt ?? (source === 'deposit' ? null : createdAt)
  const isLate = useIsPast(since === null ? null : since + SLOW_AFTER)
  return isLate || failedSends > 0
}

function useStepDetail(swap: Swap) {
  const { stage, board } = swap
  const t = useT()
  const { data: server } = useSwapServer()
  const isBoarding = stage === 'boarding'
  const { data: count } = useConfirmations(
    isBoarding ? board?.sent?.txid : undefined
  )

  if (stage === 'depositing')
    return t(isDepositEnough(swap) ? 'swap.steps.seen' : 'swap.steps.waiting')
  if (!isBoarding || count === undefined || !server) return undefined
  const total = server.boardConfirmations
  return t('swap.steps.confirmations', { count: Math.min(count, total), total })
}

/** A swap that did not end yet: what happens now and what the user has to do */
export default function SwapProgress({ swap }: { swap: Swap }) {
  const t = useT()
  const format = useFormat()
  const amounts = useAmounts()
  const accountId = useAccountId()
  const failing = useSwapServerStore((state) => state.failing)
  const cancelRef = useRef<MSheetRef>(null)
  const detail = useStepDetail(swap)
  const isSlow = useIsSlow(swap)

  const { stage, source, target, depositAddress } = swap
  const sats = getSwapSats(swap)
  const isOtherAccount = accountId !== swap.accountId
  // Paying to an address does not need the account any more
  const needsAccount =
    stage === 'created' || (stage === 'sending' && target.type === 'wallet')
  const isWaiting = needsAccount && isOtherAccount
  const isStuck =
    !!swap.problem || (canRedirect(swap) && (isWaiting || failing))
  const isDepositing = stage === 'depositing'
  const arrived = getDepositSats(swap)
  const deadline = getReturnDeadline(swap)

  function getNotice() {
    if (stage === 'boarding' && deadline !== null)
      return t('swap.canClose', { date: format.dateTime(deadline) })
    return t(isSlow ? 'swap.slow' : 'swap.keepOpen')
  }

  return (
    <MStack gap="lg">
      {!isDepositing && (
        <MStack center gap="none">
          <MAmount sats={sats} size="display" weight="bold" />
          <MFiat sats={sats} size="title" />
        </MStack>
      )}
      <SwapSteps swap={swap} detail={detail} />
      {isDepositing && depositAddress && (
        <SwapDeposit address={depositAddress} swap={swap} />
      )}
      {isStuck && <SwapProblem swap={swap} isOtherAccount={isWaiting} />}
      {!isStuck && isWaiting && (
        <MNotice icon="info" text={t('swap.problem.account')} />
      )}
      {!isStuck && failing && (
        <MNotice icon="wifiOff" text={t('swap.failing')} />
      )}
      {!isStuck && !isDepositing && !isWaiting && (
        <MNotice icon="hourglass" text={getNotice()} />
      )}
      {isDepositing && (
        <MText color="muted" center>
          {t('swap.deposit.canClose')}
        </MText>
      )}
      {source === 'deposit' && isDepositing && canCancel(swap) && (
        <MButton
          text={t('swap.cancel')}
          variant="ghost"
          onPress={() => cancelRef.current?.present()}
        />
      )}
      <MConfirmSheet
        ref={cancelRef}
        title={t('swap.cancelQuestion')}
        description={
          arrived > 0
            ? t('swap.cancelArrived', { amount: amounts.withUnit(arrived) })
            : t('swap.cancelDescription')
        }
        confirm={t('swap.cancel')}
        cancel={t('swap.keep')}
        onConfirm={() => {
          cancelRef.current?.dismiss()
          updateSwap(swap.id, { type: 'CANCELLED', at: Date.now() })
        }}
      />
    </MStack>
  )
}
