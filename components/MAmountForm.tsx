import { StyleSheet, View } from 'react-native'

import type useAmountInput from '@/hooks/useAmountInput'
import useAmounts from '@/hooks/useAmounts'
import useT from '@/hooks/useT'
import { useSettingsStore } from '@/store/settings'
import { space } from '@/styles'

import MChip from './MChip'
import MNumPad from './MNumPad'
import MText from './MText'

type MAmountFormProps = {
  input: ReturnType<typeof useAmountInput>
  /** Shows a button for the largest amount */
  max?: number
  /** Limits, what is left... */
  hint?: string
  /** The hint says why this amount is wrong */
  invalid?: boolean
}

/** Typing an amount in bitcoin or in fiat, seeing both */
export default function MAmountForm({
  input,
  max,
  hint,
  invalid = false
}: MAmountFormProps) {
  const t = useT()
  const amounts = useAmounts()
  const bitcoinUnit = useSettingsStore((state) => state.bitcoinUnit)

  const inFiat = input.mode === 'fiat'
  const typedBitcoin =
    bitcoinUnit === 'btc' ? input.text : amounts.bitcoin(input.sats)
  const fiatText = inFiat
    ? `${amounts.fiatSymbol}${input.text}`
    : amounts.fiat(input.sats)
  const canUseFiat = amounts.rate > 0

  return (
    <View style={styles.form}>
      <View style={styles.amounts}>
        <MText
          size="display"
          weight="bold"
          tabular
          center
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.5}
          color={invalid ? 'danger' : 'white'}
        >
          {inFiat ? (
            fiatText
          ) : (
            <>
              {typedBitcoin}{' '}
              <MText size="title" weight="bold" color="muted">
                {amounts.unit(input.sats)}
              </MText>
            </>
          )}
        </MText>
        <View style={styles.options}>
          {canUseFiat && (
            <MChip
              text={(inFiat ? amounts.withUnit(input.sats) : fiatText) ?? ''}
              icon="arrowUpDown"
              accessibilityHint={t('changeAmountUnit')}
              onPress={input.toggleMode}
            />
          )}
          {max !== undefined && (
            <MChip
              highlighted
              text={t('max')}
              onPress={() => input.setSats(max)}
            />
          )}
        </View>
        <MText
          size="caption"
          center
          color={invalid ? 'danger' : 'muted'}
          accessibilityLiveRegion="polite"
        >
          {hint ?? ' '}
        </MText>
      </View>
      <MNumPad
        extraKey={input.allowsDecimals ? 'DECIMAL' : undefined}
        onKeyPress={input.handleKeyPress}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  form: {
    gap: space.md
  },
  amounts: {
    alignItems: 'center',
    gap: space.xs
  },
  options: {
    minHeight: 36,
    flexDirection: 'row',
    gap: space.xs
  }
})
