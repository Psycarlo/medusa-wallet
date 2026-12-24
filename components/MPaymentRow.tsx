import { StyleSheet, View } from 'react-native'

import { SATOSHIS_IN_BITCOIN } from '@/constants/btc'
import useHistoricalPrice from '@/hooks/query/useHistoricalPrice'
import useAmounts from '@/hooks/useAmounts'
import useFormat from '@/hooks/useFormat'
import useT from '@/hooks/useT'
import { useSettingsStore } from '@/store/settings'
import { Colors, radius, space } from '@/styles'
import type { Transaction } from '@/types/transaction'
import { getPercentageChange } from '@/utils/number'

import MAmount from './MAmount'
import MIcon from './MIcon'
import MPressable from './MPressable'
import MText from './MText'

/** Smaller differences than this are only shown when asked for */
const LOW_VALUE = 0.01

type MPaymentRowProps = {
  transaction: Transaction
  /** Only needed when payments of several wallets are together */
  walletName?: string
  onPress: () => void
}

/** Value when it was made, and how much it changed since then */
function useFiatThen({ sats, timestamp }: Transaction) {
  const amounts = useAmounts()
  const format = useFormat()
  const price = useHistoricalPrice(timestamp)
  const showLowValues = useSettingsStore(
    (state) => state.displayLowValuePercentage
  )
  if (!price) return null

  const then = (sats / SATOSHIS_IN_BITCOIN) * price
  const value = amounts.fiatAt(sats, price)
  if (amounts.rate <= 0) return value

  const now = sats / amounts.rate
  if (!showLowValues && Math.abs(now - then) < LOW_VALUE) return value
  return `${value} · ${format.percentage(getPercentageChange(then, now))}`
}

export default function MPaymentRow({
  transaction,
  walletName,
  onPress
}: MPaymentRowProps) {
  const t = useT()
  const format = useFormat()
  const hideAmounts = useSettingsStore((state) => state.hideAmounts)
  const fiatThen = useFiatThen(transaction)

  const { type, state, note, sats, timestamp } = transaction
  const received = type === 'in'
  const pending = state === 'pending'
  const failed = state === 'failed'
  const details = [
    failed && t('failed'),
    pending ? t('pending') : format.time(timestamp),
    walletName
  ].filter(Boolean)

  return (
    <MPressable pressedScale={0.985} onPress={onPress} style={styles.row}>
      <View style={styles.icon}>
        {pending ? (
          <MIcon name="clock" size={18} color={Colors.bitcoin} />
        ) : failed ? (
          <MIcon name="close" size={18} color={Colors.muted} />
        ) : (
          <MIcon
            name={received ? 'inbound' : 'outbound'}
            size={18}
            color={received ? Colors.green : Colors.danger}
          />
        )}
      </View>
      <View style={styles.texts}>
        <MText weight="medium" numberOfLines={1}>
          {note ?? (received ? t('received') : t('sent'))}
        </MText>
        <MText
          size="caption"
          color={pending ? 'bitcoin' : failed ? 'danger' : 'muted'}
          numberOfLines={1}
        >
          {details.join(' · ')}
        </MText>
      </View>
      <View style={styles.amounts}>
        <MAmount
          sats={sats}
          // Nothing left the wallet
          sign={failed ? undefined : received ? '+' : '-'}
          color={failed ? 'muted' : 'white'}
          hideable
        />
        <MText size="caption" color="muted" tabular numberOfLines={1}>
          {hideAmounts || failed ? ' ' : (fiatThen ?? ' ')}
        </MText>
      </View>
    </MPressable>
  )
}

const styles = StyleSheet.create({
  row: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingVertical: space.xs
  },
  icon: {
    width: 42,
    height: 42,
    borderRadius: radius.full,
    backgroundColor: Colors.raised,
    alignItems: 'center',
    justifyContent: 'center'
  },
  texts: {
    flex: 1
  },
  amounts: {
    maxWidth: '50%',
    alignItems: 'flex-end'
  }
})
