import { useMutation } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { useRef, useState } from 'react'
import { toast } from 'sonner-native'

import { refreshPayments } from '@/api/queryClient'
import MBottomSheet, { type MSheetRef } from '@/components/MBottomSheet'
import MButton from '@/components/MButton'
import MNotice from '@/components/MNotice'
import MText from '@/components/MText'
import useBitcoinAddress from '@/hooks/query/useBitcoinAddress'
import useSwapServer from '@/hooks/query/useSwapServer'
import useAmounts from '@/hooks/useAmounts'
import useT from '@/hooks/useT'
import { returnDeposit } from '@/swaps'
import { getMinDeposit, getMissingDeposit } from '@/swaps/limits'

import SwapAddress from './SwapAddress'

/** Bitcoin that arrived without a swap: it can be swapped or sent back */
export default function SwapStray({ sats }: { sats: number }) {
  const t = useT()
  const router = useRouter()
  const amounts = useAmounts()
  const { data: server } = useSwapServer()
  const sheetRef = useRef<MSheetRef>(null)
  const [text, setText] = useState('')
  const destination = useBitcoinAddress(text)
  const address = destination.data?.address

  const giveBack = useMutation({
    mutationFn: returnDeposit,
    onSuccess: () => {
      sheetRef.current?.dismiss()
      setText('')
      toast.success(t('swap.stray.returned'))
      refreshPayments()
    },
    onError: () => toast.error(t('swap.stray.notReturned'))
  })

  const { minBoard = 0, fees } = server ?? {}
  const feeRate = fees?.boardFeeRate ?? null
  const min = getMinDeposit(minBoard, feeRate)
  const isEnough = sats >= min
  // What is added later becomes a second coin, which also has its fee
  const swapSats = isEnough
    ? sats
    : Math.max(min, sats + getMissingDeposit(sats, minBoard, feeRate))
  const missing = amounts.withUnit(swapSats - sats)

  const swapButton = (
    <MButton
      text={
        isEnough
          ? t('swap.stray.swap')
          : t('swap.stray.add', { amount: missing })
      }
      icon="zap"
      variant={isEnough ? 'primary' : 'secondary'}
      disabled={!server}
      onPress={() => {
        sheetRef.current?.dismiss()
        router.navigate({
          pathname: '/swap/new',
          params: { direction: 'toLightning', amount: String(swapSats) }
        })
      }}
    />
  )

  return (
    <>
      <MNotice
        icon="bitcoin"
        title={t('swap.stray.notice', { amount: amounts.balance(sats) })}
        text={t('swap.stray.description')}
        action={{
          text: t('swap.stray.action'),
          onPress: () => sheetRef.current?.present()
        }}
      />
      <MBottomSheet ref={sheetRef} title={t('swap.stray.action')}>
        <MText color="muted">
          {isEnough || !server
            ? t('swap.stray.choices')
            : t('swap.stray.tooLittle', {
                min: amounts.withUnit(min),
                missing
              })}
        </MText>
        {isEnough && swapButton}
        <SwapAddress
          inBottomSheet
          value={text}
          onChange={setText}
          onPaste={setText}
          invalid={destination.data === null}
        />
        <MButton
          text={t('swap.stray.return')}
          variant={isEnough ? 'secondary' : 'primary'}
          disabled={!address}
          loading={giveBack.isPending}
          onPress={() => address && giveBack.mutate(address)}
        />
        {!isEnough && swapButton}
      </MBottomSheet>
    </>
  )
}
