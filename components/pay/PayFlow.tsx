import { useEffect, useReducer, useRef, useState } from 'react'
import { StyleSheet } from 'react-native'

import { forgetPendingPayment } from '@/api/queryClient'
import MStep from '@/components/MStep'
import useWallets from '@/hooks/query/useWallets'
import useFailureNotice from '@/hooks/useFailureNotice'
import { createSendState, sendReducer, type SendState } from '@/machines/send'
import type { SuccessAction } from '@/types/lnurl'
import type { PayTarget } from '@/types/payTarget'
import { findWallet } from '@/utils/wallet'

import PayAmount from './PayAmount'
import PayResult from './PayResult'
import PayReview from './PayReview'

type PayFlowProps = {
  target: PayTarget
  initialWalletId?: string
}

/** Sats that can't be changed, if the recipient decided them */
function getFixedSats(target: PayTarget) {
  if (target.type === 'invoice') return target.sats
  const { min, max } = target.request
  return min === max ? min : null
}

/** What was paid, to follow it until it ends */
type SentPayment = {
  paymentHash: string
  walletId: string
  /** Key of the wallet that pays, the only one that can ask about it */
  inkey: string
  startedAt: number
  successAction?: SuccessAction
  error?: Error
}

export type { SentPayment }

/** Place of each phase in the way to pay */
const STEPS: Record<SendState['phase'], number> = {
  amount: 0,
  review: 1,
  paying: 1,
  paid: 2,
  pending: 2,
  failed: 2
}

/** From an amount to the result (see `machines/send.ts`) */
export default function PayFlow({ target, initialWalletId }: PayFlowProps) {
  const wallets = useWallets()
  const [walletId, setWalletId] = useState(initialWalletId)
  const wallet = findWallet(wallets, walletId)
  const [state, dispatch] = useReducer(
    sendReducer,
    getFixedSats(target),
    createSendState
  )
  const [payment, setPayment] = useState<SentPayment>()

  // Leaving does not stop a payment
  const isOpen = useRef(false)
  const showFailure = useFailureNotice()
  useEffect(() => {
    isOpen.current = true
    return () => {
      isOpen.current = false
    }
  }, [])

  function renderStep() {
    if (state.phase === 'amount' && target.type === 'lnurl')
      return (
        <PayAmount
          target={target}
          wallet={wallet}
          initial={state}
          onWalletChange={setWalletId}
          onSubmit={(sats, comment) =>
            dispatch({ type: 'AMOUNT_SET', sats, comment })
          }
        />
      )

    if (state.phase === 'review' || state.phase === 'paying')
      return (
        <PayReview
          target={target}
          wallet={wallet}
          state={state}
          onWalletChange={setWalletId}
          onEdit={() => dispatch({ type: 'EDIT_AMOUNT' })}
          onPay={(started) => {
            setPayment({ ...started, startedAt: Date.now() })
            dispatch({ type: 'PAY' })
          }}
          onSettled={(result) =>
            dispatch({ type: result === 'success' ? 'PAID' : 'UNCONFIRMED' })
          }
          onError={(error) => {
            if (!isOpen.current) {
              if (payment) forgetPendingPayment(payment.paymentHash)
              showFailure(state.sats)
              return
            }
            setPayment((current) => current && { ...current, error })
            dispatch({ type: 'FAILED' })
          }}
        />
      )

    return (
      <PayResult
        target={target}
        state={state}
        payment={payment}
        onEnd={dispatch}
        onRetry={() => dispatch({ type: 'RETRY' })}
      />
    )
  }

  return (
    <MStep index={STEPS[state.phase]} style={styles.step}>
      {renderStep()}
    </MStep>
  )
}

const styles = StyleSheet.create({
  step: {
    flex: 1
  }
})
