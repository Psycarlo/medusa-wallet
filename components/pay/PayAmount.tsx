import { useState } from 'react'
import { StyleSheet, View } from 'react-native'

import MAmountForm from '@/components/MAmountForm'
import MButton from '@/components/MButton'
import MText from '@/components/MText'
import MTextInput from '@/components/MTextInput'
import MWalletPicker from '@/components/MWalletPicker'
import useAmountInput from '@/hooks/useAmountInput'
import useAmounts from '@/hooks/useAmounts'
import useContacts from '@/hooks/useContacts'
import useT from '@/hooks/useT'
import MScreen from '@/layouts/MScreen'
import MStack from '@/layouts/MStack'
import type { SendState } from '@/machines/send'
import { space } from '@/styles'
import type { PayTarget } from '@/types/payTarget'
import type { Wallet } from '@/types/wallet'
import { getMaxSendable } from '@/utils/wallet'

type PayAmountProps = {
  target: Extract<PayTarget, { type: 'lnurl' }>
  wallet: Wallet | undefined
  /** With what was typed before, when coming back from the review */
  initial: SendState
  onWalletChange: (walletId: string) => void
  onSubmit: (sats: number, comment: string) => void
}

export default function PayAmount({
  target,
  wallet,
  initial,
  onWalletChange,
  onSubmit
}: PayAmountProps) {
  const t = useT()
  const amounts = useAmounts()
  const { findByAddress } = useContacts()
  const input = useAmountInput(initial.sats)
  const [comment, setComment] = useState(initial.comment)

  const { min, max, maxComment } = target.request
  const balance = Math.floor(wallet?.balance ?? 0)
  const { sats } = input

  function getProblem() {
    if (sats === 0) return undefined
    if (sats < min) return t('amountMin', { amount: amounts.withUnit(min) })
    if (sats > max) return t('amountMax', { amount: amounts.withUnit(max) })
    if (sats > balance) return t('errors.balance')
    return undefined
  }

  const problem = getProblem()
  const recipient =
    findByAddress(target.address)?.name ?? target.address ?? target.host

  return (
    <MScreen
      title={t('send')}
      leave="close"
      footer={
        <MButton
          text={t('continue')}
          disabled={sats === 0 || !!problem}
          onPress={() => onSubmit(sats, comment.trim())}
        />
      }
    >
      <MStack gap="md" style={styles.content}>
        <MText center color="muted" numberOfLines={2}>
          {t('payTo')} <MText weight="semibold">{recipient}</MText>
        </MText>
        <MWalletPicker
          label={t('fromWallet')}
          wallet={wallet}
          onChange={onWalletChange}
        />
        {maxComment > 0 && (
          <MTextInput
            icon="pencil"
            placeholder={t('commentOptional')}
            accessibilityLabel={t('comment')}
            value={comment}
            maxLength={maxComment}
            onChangeText={setComment}
          />
        )}
        <View style={styles.form}>
          <MAmountForm
            input={input}
            max={Math.max(Math.min(getMaxSendable(balance), max), 0)}
            hint={problem ?? t('amountMin', { amount: amounts.withUnit(min) })}
            invalid={!!problem}
          />
        </View>
      </MStack>
    </MScreen>
  )
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1
  },
  form: {
    flexGrow: 1,
    justifyContent: 'flex-end',
    paddingTop: space.md
  }
})
