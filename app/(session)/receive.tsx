import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect, useEffectEvent, useReducer, useRef, useState } from 'react'
import { Share, StyleSheet } from 'react-native'

import lnbits from '@/api/lnbits'
import { refreshPayments } from '@/api/queryClient'
import MAmount from '@/components/MAmount'
import MAmountSheet from '@/components/MAmountSheet'
import type { MSheetRef } from '@/components/MBottomSheet'
import MButton from '@/components/MButton'
import MCard from '@/components/MCard'
import MFiat from '@/components/MFiat'
import MIconButton from '@/components/MIconButton'
import MListItem from '@/components/MListItem'
import MNotice from '@/components/MNotice'
import MPressable from '@/components/MPressable'
import MQRCode from '@/components/MQRCode'
import MResult from '@/components/MResult'
import MStep from '@/components/MStep'
import MText from '@/components/MText'
import MTextSheet from '@/components/MTextSheet'
import MTimer from '@/components/MTimer'
import MWalletPicker from '@/components/MWalletPicker'
import { PAYLINK_COMMENT_CHARS } from '@/config/paylink'
import usePaylink from '@/hooks/query/usePaylink'
import usePaymentState from '@/hooks/query/usePaymentState'
import useUser from '@/hooks/query/useUser'
import useWallets from '@/hooks/query/useWallets'
import useAmounts from '@/hooks/useAmounts'
import useCopy from '@/hooks/useCopy'
import useOnline from '@/hooks/useOnline'
import useRollingNumber from '@/hooks/useRollingNumber'
import useT from '@/hooks/useT'
import MRow from '@/layouts/MRow'
import MScreen from '@/layouts/MScreen'
import MStack from '@/layouts/MStack'
import {
  getReceiveRequest,
  initialReceiveState,
  receiveReducer
} from '@/machines/receive'
import { useSettingsStore } from '@/store/settings'
import { Colors } from '@/styles'
import { decodeBolt11 } from '@/utils/bolt11'
import { getErrorKey } from '@/utils/errors'
import { shorten } from '@/utils/format'
import { getPaylinkAddress } from '@/utils/medusa'
import {
  listenToReceived,
  type ReceivedPayment
} from '@/utils/receivedPayments'
import toast from '@/utils/toast'
import { findWallet, isDefaultWallet } from '@/utils/wallet'

/** When the invoice can't be read, which only changes the countdown */
const ONE_HOUR = 60 * 60 * 1000

/** Until there is something to read. It ends with the light */
const COUNT_DELAY = 200

type ReceivedProps = { sats: number; onRestart: () => void }

/** The sats are counted while their light gathers */
function Received({ sats, onRestart }: ReceivedProps) {
  const t = useT()
  const router = useRouter()
  const counted = useRollingNumber(sats, { from: 0, delay: COUNT_DELAY })

  return (
    <MScreen
      leave="close"
      footer={
        <MStack gap="xs">
          <MButton text={t('done')} onPress={() => router.dismissTo('/')} />
          <MButton
            text={t('receiveAgain')}
            variant="ghost"
            onPress={onRestart}
          />
        </MStack>
      }
    >
      <MResult fresh way="in" tone="success" title={t('paymentReceived')}>
        <MStack center gap="none">
          <MAmount sats={counted} sign="+" size="display" weight="bold" />
          <MFiat sats={counted} size="title" />
        </MStack>
      </MResult>
    </MScreen>
  )
}

export default function Receive() {
  const t = useT()
  const { copy, copied } = useCopy()
  const amounts = useAmounts()
  const queryClient = useQueryClient()
  const params = useLocalSearchParams<{ walletId?: string }>()
  const lnbitsUrl = useSettingsStore((state) => state.lnbitsUrl)

  const online = useOnline()
  const { isError: isServerLost } = useUser()
  const wallets = useWallets()
  const [walletId, setWalletId] = useState(params.walletId)
  const wallet = findWallet(wallets, walletId)
  const ownsAddress = !!wallet && isDefaultWallet(wallet.id, wallets)

  const paylink = usePaylink()
  const address = paylink.data
    ? getPaylinkAddress(paylink.data.username, lnbitsUrl)
    : undefined

  const [state, dispatch] = useReducer(receiveReducer, initialReceiveState)
  const request = getReceiveRequest(state, ownsAddress && !!address)
  const amountSheetRef = useRef<MSheetRef>(null)
  const noteSheetRef = useRef<MSheetRef>(null)

  const createInvoice = useMutation({
    mutationFn: async ({
      amount,
      comment
    }: {
      amount: number
      comment: string
    }) => {
      const invoice = await lnbits.createInvoice(
        amount,
        wallet?.inkey ?? '',
        comment || undefined
      )
      const expiresAt =
        decodeBolt11(invoice.bolt11)?.expiresAt ?? Date.now() + ONE_HOUR
      return { ...invoice, expiresAt }
    }
  })

  const createAddress = useMutation({
    mutationFn: () => lnbits.createPaylink(wallets[0]?.adminkey ?? ''),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['paylink'] }),
    onError: (error) => toast.error(t(getErrorKey(error)))
  })

  const { state: paymentState } = usePaymentState(
    state.invoice?.paymentHash,
    wallet?.inkey
  )
  const handlePaid = useEffectEvent(() => {
    if (!state.invoice) return
    dispatch({ type: 'PAID', bolt11: state.invoice.bolt11 })
    refreshPayments()
  })
  useEffect(() => {
    if (paymentState === 'success') handlePaid()
  }, [paymentState])

  const handleReceived = useEffectEvent(({ sats, inkey }: ReceivedPayment) => {
    if (request.type !== 'address' || inkey !== wallet?.inkey) return false
    dispatch({ type: 'RECEIVED', sats })
    return true
  })
  useEffect(() => listenToReceived((payment) => handleReceived(payment)), [])

  function ask(amount: number, comment: string) {
    dispatch({ type: 'AMOUNT_SET', amount, comment })
    createInvoice.mutate(
      { amount, comment },
      // These only run for the last request: what an older one answers must
      // not touch the invoice that replaced it
      {
        onSuccess: (invoice) =>
          dispatch({ type: 'INVOICE_CREATED', invoice, amount, comment }),
        onError: (error) => {
          dispatch({ type: 'INVOICE_FAILED' })
          toast.error(t(getErrorKey(error)))
        }
      }
    )
  }

  function clearAmount() {
    createInvoice.reset()
    dispatch({ type: 'AMOUNT_CLEARED' })
  }

  function handleWallet(id: string) {
    setWalletId(id)
    // The invoice belongs to the other wallet
    clearAmount()
  }

  function handleExpire(bolt11: string) {
    dispatch({ type: 'EXPIRED', bolt11 })
    toast.info(t('invoiceExpired'))
  }

  if (request.type === 'paid')
    return (
      <MStep fill ends index={1}>
        <Received
          sats={request.sats}
          onRestart={() => dispatch({ type: 'RESTART' })}
        />
      </MStep>
    )

  const isInvoice = request.type === 'invoice'
  const isCreating =
    createInvoice.isPending || (ownsAddress && paylink.isPending && !isInvoice)
  const value = isInvoice
    ? request.bolt11
    : request.type === 'address'
      ? address
      : undefined
  // Capital letters make a simpler code, and invoices allow them
  const qrValue = isInvoice
    ? `LIGHTNING:${request.bolt11.toUpperCase()}`
    : value && `lightning:${paylink.data?.lnurl ?? value}`

  return (
    <MStep fill index={0}>
      <MScreen
        title={t('receive')}
        leave="close"
        footer={
          // In their place while there is nothing to copy yet
          (value || isCreating) && (
            <MRow gap="sm">
              <MButton
                text={t('share')}
                icon="share"
                variant="secondary"
                disabled={!value}
                style={styles.button}
                onPress={() => value && Share.share({ message: value })}
              />
              {/* At the end: Android covers the other corner when something is
                copied, and nobody would see that it was done */}
              <MButton
                text={t('copy')}
                icon="copy"
                doneText={t('copied')}
                done={copied}
                disabled={!value}
                style={styles.button}
                onPress={() => value && copy(value)}
              />
            </MRow>
          )
        }
      >
        <MStack gap="lg">
          <MWalletPicker
            label={t('toWallet')}
            wallet={wallet}
            // Somebody else looks at this screen
            hidesBalance
            onChange={handleWallet}
          />
          {(!online || isServerLost) && (
            <MNotice icon="wifiOff" tone="danger" text={t('cantReceive')} />
          )}
          <MStack center gap="sm">
            <MPressable
              accessibilityLabel={value ? undefined : t('invoicePlaceholder')}
              accessible={!value}
              disabled={!!value || isCreating}
              onPress={() => amountSheetRef.current?.present()}
            >
              <MQRCode
                value={qrValue}
                label={isInvoice ? t('invoiceCode') : t('addressCode')}
                loading={isCreating}
                placeholder={t('invoicePlaceholder')}
              />
            </MPressable>
            {state.amount > 0 && (
              <MAmount sats={state.amount} size="heading" weight="bold" />
            )}
            {/* Empty lines for what comes with the invoice */}
            {(value || isCreating) && (
              <MText weight="medium" center numberOfLines={1}>
                {value && isInvoice ? shorten(value, 12) : (value ?? ' ')}
              </MText>
            )}
            {state.amount > 0 && (
              <MRow gap="xxs">
                <MText size="caption" color="muted">
                  {isInvoice ? t('expiresIn') : ' '}
                </MText>
                {isInvoice && (
                  <MTimer
                    expiresAt={request.expiresAt}
                    onExpire={() => handleExpire(request.bolt11)}
                  />
                )}
              </MRow>
            )}
            {!value && ownsAddress && paylink.isSuccess && !address && (
              <MButton
                text={t('getAddress')}
                size="small"
                variant="secondary"
                icon="zap"
                loading={createAddress.isPending}
                onPress={() => createAddress.mutate()}
              />
            )}
          </MStack>
          <MCard list>
            <MListItem
              icon="coins"
              title={t('amount')}
              subtitle={
                state.amount > 0
                  ? amounts.withUnit(state.amount)
                  : t(value ? 'amountOptional' : 'amountMissing')
              }
              onPress={() => amountSheetRef.current?.present()}
              trailing={
                state.amount > 0 ? (
                  <MIconButton
                    inline
                    icon="close"
                    label={t('clearAmount')}
                    size={18}
                    color={Colors.muted}
                    onPress={clearAmount}
                  />
                ) : undefined
              }
            />
            {state.amount > 0 && (
              <MListItem
                icon="pencil"
                title={t('note')}
                subtitle={state.comment || t('noteOptional')}
                onPress={() => noteSheetRef.current?.present()}
              />
            )}
          </MCard>
        </MStack>
        <MAmountSheet
          ref={amountSheetRef}
          title={t('amountToReceive')}
          value={state.amount}
          onSave={(amount) => {
            amountSheetRef.current?.dismiss()
            ask(amount, state.comment)
          }}
        />
        <MTextSheet
          ref={noteSheetRef}
          title={t('note')}
          description={t('noteDescription')}
          value={state.comment}
          maxLength={PAYLINK_COMMENT_CHARS}
          onSave={(comment) => {
            noteSheetRef.current?.dismiss()
            ask(state.amount, comment)
          }}
        />
      </MScreen>
    </MStep>
  )
}

const styles = StyleSheet.create({
  button: {
    flex: 1
  }
})
