import { StyleSheet, View } from 'react-native'

import type useAmountInput from '@/hooks/useAmountInput'
import useAmounts from '@/hooks/useAmounts'
import useT from '@/hooks/useT'
import { useSettingsStore } from '@/store/settings'
import { Colors, radius, space } from '@/styles'

import MIcon from './MIcon'
import MNumPad from './MNumPad'
import MPressable from './MPressable'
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

/** The chips are lower than what a finger needs */
const CHIP_SLOP = { top: 4, bottom: 4 }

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
  const bitcoinText = `${
    !inFiat && bitcoinUnit === 'btc' ? input.text : amounts.bitcoin(input.sats)
  } ${amounts.unit(input.sats)}`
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
          {inFiat ? fiatText : bitcoinText}
        </MText>
        <View style={styles.options}>
          {canUseFiat && (
            <MPressable
              accessibilityLabel={(inFiat ? bitcoinText : fiatText) ?? ''}
              accessibilityHint={t('changeAmountUnit')}
              hitSlop={CHIP_SLOP}
              onPress={input.toggleMode}
              style={styles.chip}
            >
              <MText weight="medium" tabular>
                {inFiat ? bitcoinText : fiatText}
              </MText>
              <MIcon name="arrowUpDown" size={14} color={Colors.bitcoin} />
            </MPressable>
          )}
          {max !== undefined && (
            <MPressable
              accessibilityLabel={t('max')}
              hitSlop={CHIP_SLOP}
              onPress={() => input.setSats(max)}
              style={styles.chip}
            >
              <MText weight="medium" color="bitcoin">
                {t('max')}
              </MText>
            </MPressable>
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
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    height: 36,
    paddingHorizontal: space.sm,
    borderRadius: radius.full,
    backgroundColor: Colors.raised,
    borderWidth: 1,
    borderColor: Colors.border
  }
})
