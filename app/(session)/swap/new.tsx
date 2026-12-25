import { useMutation } from '@tanstack/react-query'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useRef, useState } from 'react'
import { StyleSheet } from 'react-native'

import MAmount from '@/components/MAmount'
import MAmountSheet from '@/components/MAmountSheet'
import MBottomSheet, { type MSheetRef } from '@/components/MBottomSheet'
import MButton from '@/components/MButton'
import MEmptyState from '@/components/MEmptyState'
import MFiat from '@/components/MFiat'
import MNotice from '@/components/MNotice'
import MPressable from '@/components/MPressable'
import MSegmented from '@/components/MSegmented'
import MText from '@/components/MText'
import MWalletPicker from '@/components/MWalletPicker'
import SwapAddress from '@/components/swap/SwapAddress'
import SwapGate from '@/components/swap/SwapGate'
import SwapQuote from '@/components/swap/SwapQuote'
import SwapTotal from '@/components/swap/SwapTotal'
import useAccountId from '@/hooks/useAccountId'
import useAmounts from '@/hooks/useAmounts'
import useSwapForm, { type SwapParams } from '@/hooks/useSwapForm'
import useT from '@/hooks/useT'
import MScreen from '@/layouts/MScreen'
import MStack from '@/layouts/MStack'
import type { SwapTarget } from '@/machines/swap'
import { getActiveSwap, useSwapsStore } from '@/store/swaps'
import { Colors, radius, space } from '@/styles'
import { startSwap } from '@/swaps'
import { getSwapErrorKey } from '@/swaps/errors'
import toast from '@/utils/toast'

function SwapForm() {
  const t = useT()
  const router = useRouter()
  const amounts = useAmounts()
  const accountId = useAccountId()
  const params = useLocalSearchParams<SwapParams>()
  const backedUp = useSwapsStore((state) => !!state.wallet?.backedUp)
  const amountSheetRef = useRef<MSheetRef>(null)
  const backupSheetRef = useRef<MSheetRef>(null)

  const form = useSwapForm(params)
  const { source, direction, wallet, address, sats, server, quote, range } =
    form
  const fromPhone = source === 'phone'
  const toAddress = direction === 'toOnchain'

  const start = useMutation({
    mutationFn: () => {
      const target: SwapTarget =
        toAddress && address ? { type: 'address', address } : { type: 'wallet' }
      return startSwap({
        source,
        target,
        sats,
        accountId: accountId ?? '',
        walletId: wallet?.id ?? '',
        maxFeeRate: quote?.maxFeeRate ?? 0
      })
    },
    onSuccess: ({ id }) =>
      router.replace({ pathname: '/swap/[id]', params: { id } }),
    onError: (error) => toast.error(t(getSwapErrorKey(error)))
  })

  function getAmountProblem() {
    if (!range || fromPhone) return undefined
    const { min, max } = range
    if (source === 'wallet' && max < min)
      return t('swap.lowBalance', { amount: amounts.withUnit(min) })
    if (sats === 0) return undefined
    if (sats < min) return t('amountMin', { amount: amounts.withUnit(min) })
    if (sats > max) return t('amountMax', { amount: amounts.withUnit(max) })
    return undefined
  }

  const problem = getAmountProblem()
  const isReady =
    !!quote &&
    quote.arrives > 0 &&
    !!wallet &&
    !!accountId &&
    !problem &&
    (!toAddress || !!address)

  function handleStart() {
    // The sats of a deposit stay on the phone for an hour or more
    if (source === 'deposit' && !backedUp) backupSheetRef.current?.present()
    else start.mutate()
  }

  function getStartText() {
    if (toAddress && !address) return t('swap.enterAddress')
    if (source === 'deposit' && !form.isDeposited) return t('swap.getAddress')
    return t('swap.start', { amount: amounts.withUnit(sats) })
  }

  const needsAmount = sats === 0 && !fromPhone

  return (
    <MScreen
      title={fromPhone ? t('swap.phone.title') : t('swap.title')}
      leave="close"
      footer={
        needsAmount ? (
          <MButton
            text={t('swap.enterAmount')}
            disabled={!range || range.max < range.min}
            loading={server.isPending}
            onPress={() => amountSheetRef.current?.present()}
          />
        ) : (
          <MStack gap="sm">
            {quote && !problem && <SwapTotal quote={quote} />}
            <MButton
              text={getStartText()}
              disabled={!isReady}
              loading={start.isPending}
              onPress={handleStart}
            />
          </MStack>
        )
      }
    >
      <MSegmented
        value={direction}
        onChange={form.setDirection}
        options={
          fromPhone
            ? [
                { value: 'toLightning', label: t('swap.phone.toWallet') },
                { value: 'toOnchain', label: t('swap.phone.toAddress') }
              ]
            : [
                { value: 'toOnchain', label: t('swap.toOnchain') },
                { value: 'toLightning', label: t('swap.toLightning') }
              ]
        }
      />
      <MPressable
        accessibilityHint={fromPhone ? undefined : t('swap.enterAmount')}
        disabled={fromPhone || !range}
        pressedScale={0.985}
        onPress={() => amountSheetRef.current?.present()}
        style={styles.amount}
      >
        <MAmount
          sats={sats}
          size="display"
          weight="bold"
          color={problem ? 'danger' : needsAmount ? 'muted' : 'white'}
        />
        <MFiat sats={sats} size="title" />
        <MText
          size="caption"
          color={problem ? 'danger' : 'muted'}
          center
          accessibilityLiveRegion="polite"
        >
          {problem ??
            (fromPhone ? t('swap.phone.all') : t('swap.changeAmount'))}
        </MText>
      </MPressable>
      <MStack gap="md">
        {(!toAddress || source === 'wallet') && (
          <MWalletPicker
            label={toAddress ? t('fromWallet') : t('toWallet')}
            wallet={wallet}
            onChange={form.setWalletId}
          />
        )}
        {toAddress && (
          <SwapAddress
            value={form.text}
            onChange={form.setText}
            onPaste={form.paste}
            onScan={() =>
              router.navigate({
                pathname: '/scan',
                params: {
                  ...(wallet && { walletId: wallet.id }),
                  ...(fromPhone && { source: 'phone' })
                }
              })
            }
            invalid={form.isAddressWrong}
          />
        )}
      </MStack>
      {server.isError ? (
        <MNotice
          icon="wifiOff"
          tone="danger"
          text={t(getSwapErrorKey(server.error))}
          action={{
            text: t('tryAgain'),
            loading: server.isFetching,
            onPress: () => server.refetch()
          }}
        />
      ) : (
        sats > 0 && (
          <SwapQuote
            quote={quote}
            sats={sats}
            source={source}
            target={toAddress ? 'address' : 'wallet'}
            held={form.held}
            confirmations={server.data?.boardConfirmations ?? 0}
          />
        )
      )}
      <MAmountSheet
        ref={amountSheetRef}
        title={toAddress ? t('swap.amountToSwap') : t('swap.amountToDeposit')}
        value={sats}
        limits={range}
        canUseMax={source === 'wallet'}
        onSave={(value) => {
          amountSheetRef.current?.dismiss()
          form.setSats(value)
        }}
      />
      <MBottomSheet ref={backupSheetRef} title={t('swap.backup.title')}>
        <MText color="muted">{t('swap.backup.description')}</MText>
        <MStack gap="xs">
          <MButton
            text={t('swap.backup.save')}
            onPress={() => {
              backupSheetRef.current?.dismiss()
              router.navigate('/swap/phrase')
            }}
          />
          <MButton
            text={t('swap.backup.later')}
            variant="ghost"
            onPress={() => {
              backupSheetRef.current?.dismiss()
              start.mutate()
            }}
          />
        </MStack>
      </MBottomSheet>
    </MScreen>
  )
}

/** Only one swap at a time, so its sats are never mixed with others */
function SwapRunning({ id }: { id: string }) {
  const t = useT()
  const router = useRouter()

  return (
    <MScreen title={t('swap.title')} leave="close">
      <MEmptyState
        icon="hourglass"
        title={t('swap.oneAtATime')}
        description={t('swap.oneAtATimeDescription')}
        action={{
          text: t('swap.open'),
          onPress: () =>
            router.replace({ pathname: '/swap/[id]', params: { id } })
        }}
      />
    </MScreen>
  )
}

export default function NewSwap() {
  const active = useSwapsStore(getActiveSwap)
  // The swap started here is active before the form leaves the screen
  const [wasRunning] = useState(!!active)

  return (
    <SwapGate asScreen>
      {active && wasRunning ? <SwapRunning id={active.id} /> : <SwapForm />}
    </SwapGate>
  )
}

const styles = StyleSheet.create({
  amount: {
    alignItems: 'center',
    gap: space.xxs,
    paddingVertical: space.md,
    borderRadius: radius.md,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border
  }
})
