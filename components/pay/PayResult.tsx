import { useRouter } from 'expo-router'
import { useEffect, useEffectEvent, useRef } from 'react'

import { forgetPendingPayment, refreshPayments } from '@/api/queryClient'
import MAmount from '@/components/MAmount'
import type { MSheetRef } from '@/components/MBottomSheet'
import MButton from '@/components/MButton'
import MCard from '@/components/MCard'
import MContactSheet from '@/components/MContactSheet'
import MDetail from '@/components/MDetail'
import MFiat from '@/components/MFiat'
import MNotice from '@/components/MNotice'
import MResult from '@/components/MResult'
import usePaymentState from '@/hooks/query/usePaymentState'
import useContacts from '@/hooks/useContacts'
import useT from '@/hooks/useT'
import MScreen from '@/layouts/MScreen'
import MStack from '@/layouts/MStack'
import type { TranslationKey } from '@/locales'
import {
  readPaymentState,
  type SendEvent,
  type SendState
} from '@/machines/send'
import type { PayTarget } from '@/types/payTarget'
import { getErrorKey } from '@/utils/errors'
import haptics from '@/utils/haptics'

import type { SentPayment } from './PayFlow'
import PayMessage from './PayMessage'

/** Paying the same invoice again can only fail again */
const INVOICE_ENDED = new Set<TranslationKey>([
  'errors.alreadyPaid',
  'errors.invoiceExpired',
  'errors.invoiceFailed'
])

type PayResultProps = {
  target: PayTarget
  state: SendState
  payment?: SentPayment
  /** The server said how a pending payment ended */
  onEnd: (event: SendEvent) => void
  onRetry: () => void
}

export default function PayResult({
  target,
  state,
  payment,
  onEnd,
  onRetry
}: PayResultProps) {
  const t = useT()
  const router = useRouter()
  const { findByAddress } = useContacts()
  const contactSheetRef = useRef<MSheetRef>(null)

  const { phase, sats } = state
  const pending = phase === 'pending'
  const {
    state: serverState,
    checkedAt,
    isUnreachable
  } = usePaymentState(
    pending ? payment?.paymentHash : undefined,
    payment?.inkey
  )
  // The server never said that it has the payment
  const isUnknown =
    serverState === null || (serverState === undefined && isUnreachable)

  const handleAnswer = useEffectEvent(
    (answer: typeof serverState, answeredAt: number) => {
      if (!pending || !payment) return
      const event = readPaymentState(answer, answeredAt, payment.startedAt)
      if (!event) return
      onEnd(event)
      forgetPendingPayment(payment.paymentHash)
      refreshPayments()
    }
  )
  useEffect(() => {
    handleAnswer(serverState, checkedAt)
  }, [serverState, checkedAt])

  useEffect(() => {
    if (phase === 'paid') haptics.success()
    if (phase === 'failed') haptics.error()
  }, [phase])

  const address = target.type === 'lnurl' ? target.address : undefined
  const contact = findByAddress(address)
  const canSaveContact = phase === 'paid' && !!address && !contact
  const recipient =
    target.type === 'lnurl'
      ? (contact?.name ?? address ?? target.host)
      : target.invoice.description

  const amount = (
    <MStack center gap="none">
      <MAmount sats={sats} sign="-" size="display" weight="bold" />
      <MFiat sats={sats} size="title" />
    </MStack>
  )

  function close() {
    router.dismissTo('/')
  }

  if (phase === 'failed') {
    const reason = payment?.error && getErrorKey(payment.error)
    // Other recipients give a new invoice each time
    const hasEnded =
      target.type === 'invoice' && !!reason && INVOICE_ENDED.has(reason)

    return (
      <MScreen
        leave="close"
        onLeave={close}
        footer={
          hasEnded ? (
            <MButton text={t('close')} onPress={close} />
          ) : (
            <MButton text={t('tryAgain')} onPress={onRetry} />
          )
        }
      >
        <MResult
          tone="danger"
          title={t('paymentFailed')}
          description={t('paymentFailedDescription')}
        />
        {reason && <MNotice icon="info" text={t(reason)} />}
      </MScreen>
    )
  }

  return (
    <MScreen
      leave="close"
      onLeave={close}
      footer={
        <MStack gap="xs">
          <MButton text={t('done')} onPress={close} />
          {phase === 'paid' && payment && (
            <MButton
              text={t('details')}
              variant="ghost"
              onPress={() =>
                router.navigate({
                  pathname: '/transaction/[id]',
                  params: {
                    id: payment.paymentHash,
                    type: 'out',
                    walletId: payment.walletId
                  }
                })
              }
            />
          )}
        </MStack>
      }
    >
      {pending ? (
        <MResult
          key="pending"
          tone="pending"
          title={t(isUnknown ? 'notConfirmed' : 'onItsWay')}
          description={t(
            isUnknown ? 'notConfirmedDescription' : 'onItsWayDescription'
          )}
        >
          {amount}
        </MResult>
      ) : (
        <MResult key="paid" tone="success" title={t('paymentSent')}>
          {amount}
        </MResult>
      )}
      <MStack gap="sm">
        {phase === 'paid' && payment?.successAction && (
          <PayMessage {...payment.successAction} />
        )}
        {!!recipient && (
          <MCard list>
            <MDetail
              label={target.type === 'lnurl' ? t('payTo') : t('description')}
              lines={4}
            >
              {recipient}
            </MDetail>
          </MCard>
        )}
        {canSaveContact && (
          <MButton
            text={t('saveContact')}
            icon="contact"
            variant="secondary"
            onPress={() => contactSheetRef.current?.present()}
          />
        )}
      </MStack>
      <MContactSheet ref={contactSheetRef} contact={{ address }} />
    </MScreen>
  )
}
