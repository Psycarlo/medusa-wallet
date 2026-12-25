import { useMutation, useQuery } from '@tanstack/react-query'
import { useState } from 'react'

import lnbits from '@/api/lnbits'
import lnurl from '@/api/lnurl'
import { payInvoice } from '@/api/pay'
import { refreshPayments } from '@/api/queryClient'
import MAmount from '@/components/MAmount'
import MButton from '@/components/MButton'
import MCard from '@/components/MCard'
import MDetail from '@/components/MDetail'
import MFiat from '@/components/MFiat'
import MNotice from '@/components/MNotice'
import MSkeleton from '@/components/MSkeleton'
import MTimer from '@/components/MTimer'
import MWalletPicker from '@/components/MWalletPicker'
import useAmounts from '@/hooks/useAmounts'
import useContacts from '@/hooks/useContacts'
import useT from '@/hooks/useT'
import MScreen from '@/layouts/MScreen'
import MStack from '@/layouts/MStack'
import type { SendState } from '@/machines/send'
import type { PayTarget } from '@/types/payTarget'
import type { PaymentState } from '@/types/transaction'
import type { Wallet } from '@/types/wallet'
import { decodeBolt11 } from '@/utils/bolt11'
import { getErrorKey } from '@/utils/errors'
import { shorten } from '@/utils/format'
import { estimateFeeReserve } from '@/utils/wallet'

import type { SentPayment } from './PayFlow'

type PayReviewProps = {
  target: PayTarget
  wallet: Wallet | undefined
  state: SendState
  onWalletChange: (walletId: string) => void
  onEdit: () => void
  onPay: (payment: Omit<SentPayment, 'startedAt' | 'error'>) => void
  /** The payment ended, or nobody knows how it ended */
  onSettled: (state: PaymentState) => void
  /** Nothing was paid */
  onError: (error: Error) => void
}

/** The invoice to pay. Recipients with an address make one for each payment */
function useInvoice(target: PayTarget, { sats, comment }: SendState) {
  return useQuery({
    queryKey: ['payInvoice', target, sats, comment],
    queryFn: async () => {
      if (target.type === 'invoice')
        return { ...target.invoice, successAction: undefined }

      const { bolt11, successAction } = await lnurl.getInvoice(
        target.request.callback,
        sats,
        comment
      )
      return { ...decodeBolt11(bolt11)!, successAction }
    },
    staleTime: Infinity,
    // Paying again needs a new invoice
    gcTime: 0
  })
}

/** Highest routing fee, `undefined` while the server is asked */
function useFeeReserve(bolt11: string | undefined, sats: number) {
  const { data, isError } = useQuery({
    queryKey: ['feeReserve', bolt11],
    queryFn: () => lnbits.getFeeReserve(bolt11!),
    enabled: !!bolt11,
    staleTime: Infinity,
    gcTime: 0,
    retry: false
  })
  return isError ? estimateFeeReserve(sats) : data
}

/** Everything there is to know before the sats leave */
export default function PayReview({
  target,
  wallet,
  state,
  onWalletChange,
  onEdit,
  onPay,
  onSettled,
  onError
}: PayReviewProps) {
  const t = useT()
  const amounts = useAmounts()
  const { findByAddress } = useContacts()

  const invoice = useInvoice(target, state)
  const feeReserve = useFeeReserve(invoice.data?.bolt11, state.sats)
  const [expired, setExpired] = useState(
    () => target.type === 'invoice' && target.invoice.expiresAt <= Date.now()
  )

  const pay = useMutation({
    mutationFn: ({
      from,
      bolt11,
      paymentHash,
      successAction
    }: { from: Wallet } & NonNullable<typeof invoice.data>) =>
      payInvoice(bolt11, paymentHash, from, {
        comment: state.comment,
        successAction
      }),
    onSuccess: onSettled,
    onError,
    onSettled: () => refreshPayments()
  })

  // An invoice of a recipient with an address can be replaced by a new one
  function handleExpire() {
    if (state.phase !== 'review') return
    if (target.type === 'invoice') setExpired(true)
    else invoice.refetch()
  }
  const expiresAt = invoice.data?.expiresAt
  // One that was over when it came only tells that the clock is wrong
  const hasTimer = !!expiresAt && expiresAt > invoice.dataUpdatedAt

  const paying = state.phase === 'paying'
  const balance = Math.floor(wallet?.balance ?? 0)
  const lacksBalance = state.sats > balance
  const lacksFee = !lacksBalance && state.sats + (feeReserve ?? 0) > balance

  const address = target.type === 'lnurl' ? target.address : undefined
  const recipient =
    target.type === 'lnurl'
      ? (address ?? target.host)
      : shorten(target.invoice.bolt11, 10)
  const contact = findByAddress(address)
  const description =
    target.type === 'invoice'
      ? target.invoice.description
      : target.request.description

  function handlePay() {
    if (!wallet || !invoice.data) return
    const { paymentHash, successAction } = invoice.data
    const { id: walletId, inkey } = wallet
    onPay({ paymentHash, walletId, inkey, successAction })
    pay.mutate({ ...invoice.data, from: wallet })
  }

  return (
    <MScreen
      title={t('review')}
      leave={state.fixedAmount || paying ? 'close' : 'back'}
      onLeave={state.fixedAmount || paying ? undefined : onEdit}
      footer={
        <MButton
          text={t('payAmount', { amount: amounts.withUnit(state.sats) })}
          disabled={!wallet || lacksBalance || expired || invoice.isError}
          loading={paying || invoice.isFetching}
          onPress={handlePay}
        />
      }
    >
      <MStack gap="lg">
        <MStack center gap="none">
          <MAmount sats={state.sats} size="display" weight="bold" />
          <MFiat sats={state.sats} size="title" />
        </MStack>
        <MWalletPicker
          label={t('fromWallet')}
          wallet={wallet}
          disabled={paying}
          onChange={onWalletChange}
        />
        <MCard list>
          {contact && <MDetail label={t('contact')}>{contact.name}</MDetail>}
          <MDetail label={t('recipient')}>{recipient}</MDetail>
          {!!description && (
            <MDetail label={t('description')} lines={4}>
              {description}
            </MDetail>
          )}
          {!!state.comment && (
            <MDetail label={t('comment')} lines={4}>
              {state.comment}
            </MDetail>
          )}
          {/* Without an invoice nobody knows it */}
          {!invoice.isError && (
            <MDetail label={t('fee')}>
              {feeReserve === undefined ? (
                <MSkeleton width={96} height={14} />
              ) : (
                t('feeUpTo', { amount: amounts.withUnit(feeReserve) })
              )}
            </MDetail>
          )}
          {(invoice.isPending || hasTimer) && !expired && (
            <MDetail label={t('expiresIn')}>
              {hasTimer ? (
                <MTimer expiresAt={expiresAt} onExpire={handleExpire} />
              ) : (
                <MSkeleton width={48} height={14} />
              )}
            </MDetail>
          )}
        </MCard>
        {invoice.isError && (
          <MNotice
            icon="triangleAlert"
            tone="danger"
            text={t(getErrorKey(invoice.error))}
            action={{
              text: t('tryAgain'),
              loading: invoice.isFetching,
              onPress: () => invoice.refetch()
            }}
          />
        )}
        {expired && (
          <MNotice
            icon="clock"
            tone="danger"
            text={t('errors.invoiceExpired')}
          />
        )}
        {lacksBalance && (
          <MNotice
            icon="triangleAlert"
            tone="danger"
            text={t('errors.balance')}
          />
        )}
        {lacksFee && <MNotice icon="info" text={t('lowBalanceForFee')} />}
      </MStack>
    </MScreen>
  )
}
