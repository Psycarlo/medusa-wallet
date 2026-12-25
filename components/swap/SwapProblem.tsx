import { useRef } from 'react'

import type { MSheetRef } from '@/components/MBottomSheet'
import MButton from '@/components/MButton'
import MNotice from '@/components/MNotice'
import useAmounts from '@/hooks/useAmounts'
import useFormat from '@/hooks/useFormat'
import useT from '@/hooks/useT'
import MStack from '@/layouts/MStack'
import type { Swap } from '@/machines/swap'
import { updateSwap } from '@/swaps'

import SwapRedirect from './SwapRedirect'

type SwapProblemProps = {
  swap: Swap
  /** The account of the swap is not the one that is signed in */
  isOtherAccount: boolean
}

/** The sats wait on the phone until the user decides about them */
export default function SwapProblem({
  swap,
  isOtherAccount
}: SwapProblemProps) {
  const t = useT()
  const format = useFormat()
  const amounts = useAmounts()
  const redirectRef = useRef<MSheetRef>(null)
  const { problem } = swap

  function getText() {
    switch (problem?.type) {
      case 'fee':
        return t('swap.problem.fee', {
          fee: amounts.withUnit(problem.fee),
          amount: amounts.withUnit(problem.sats),
          percentage: format.number((problem.fee / problem.sats) * 100),
          arrives: amounts.withUnit(problem.sats - problem.fee)
        })
      case 'tooSmall':
        return t('swap.problem.tooSmall', {
          amount: amounts.withUnit(problem.sats)
        })
      case 'notSent':
        return t('swap.problem.notSent')
      default:
        return isOtherAccount
          ? t('swap.problem.account')
          : t('swap.problem.waiting')
    }
  }

  return (
    <MStack gap="sm">
      <MNotice
        icon="triangleAlert"
        tone={problem ? 'danger' : 'info'}
        title={t('swap.problem.title')}
        text={getText()}
      />
      {problem && problem.type !== 'tooSmall' && (
        <MButton
          text={
            problem.type === 'fee' ? t('swap.problem.accept') : t('tryAgain')
          }
          // Paying more is not what the app suggests
          variant={problem.type === 'fee' ? 'secondary' : 'primary'}
          onPress={() => updateSwap(swap.id, { type: 'RETRIED' })}
        />
      )}
      <MButton
        text={t('swap.redirect')}
        variant="secondary"
        onPress={() => redirectRef.current?.present()}
      />
      <MButton
        text={t('swap.keepHere')}
        variant="ghost"
        onPress={() =>
          updateSwap(swap.id, { type: 'CANCELLED', at: Date.now() })
        }
      />
      <SwapRedirect ref={redirectRef} swap={swap} />
    </MStack>
  )
}
