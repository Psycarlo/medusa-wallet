import { StyleSheet, View } from 'react-native'

import MText from '@/components/MText'
import { HIGH_FEE_RATE } from '@/config/swaps'
import useAmounts from '@/hooks/useAmounts'
import useFormat from '@/hooks/useFormat'
import useT from '@/hooks/useT'
import MRow from '@/layouts/MRow'
import MStack from '@/layouts/MStack'
import type { SwapQuote } from '@/swaps/quote'

/** What arrives and what it costs, next to the button that accepts it */
export default function SwapTotal({ quote }: { quote: SwapQuote }) {
  const t = useT()
  const format = useFormat()
  const amounts = useAmounts()

  const { fee, feeRate, arrives } = quote
  const percentage = format.number(feeRate * 100, 1)

  return (
    <MStack gap="xs">
      <MRow justify="space-between">
        <View style={styles.texts}>
          <MText weight="medium">{t('swap.quote.arrives')}</MText>
          <MText size="caption" color="muted" tabular>
            {t('swap.quote.feesShare', {
              amount: amounts.withUnit(fee),
              percentage
            })}
          </MText>
        </View>
        <MText
          size="title"
          weight="bold"
          color="bitcoin"
          tabular
          numberOfLines={1}
          adjustsFontSizeToFit
          style={styles.arrives}
        >
          {`≈ ${amounts.withUnit(arrives)}`}
        </MText>
      </MRow>
      {feeRate > HIGH_FEE_RATE && (
        <MText size="caption" color="danger">
          {t('swap.quote.highFee', { percentage })}
        </MText>
      )}
    </MStack>
  )
}

const styles = StyleSheet.create({
  texts: {
    flex: 1
  },
  arrives: {
    flexShrink: 1
  }
})
